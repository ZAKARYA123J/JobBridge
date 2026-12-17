package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/config"
	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/httpapi"
	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/rooms"
	"github.com/jobbridge/video-server/internal/signaling"
	"github.com/jobbridge/video-server/internal/webrtc"
)

func main() {
	if err := run(); err != nil {
		slog.Error("video server exited with error", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	logger := newLogger(cfg)
	slog.SetDefault(logger)

	publicKey, err := auth.LoadRSAPublicKey(cfg.JWT.PublicKeyPath)
	if err != nil {
		return err
	}
	verifier := auth.NewVerifier(publicKey, cfg.JWT.Issuer, cfg.JWT.Audience, cfg.JWT.Leeway)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	appMetrics := &metrics.Metrics{}
	store, err := newStore(ctx, cfg)
	if err != nil {
		return err
	}
	defer func() {
		if closeErr := store.Close(); closeErr != nil {
			logger.Warn("close store failed", "error", closeErr)
		}
	}()

	dispatcher := events.NewDispatcher(events.DispatcherOptions{
		BaseURL: cfg.LaravelInternalURL,
		Secret:  cfg.WebhookSecret,
		Timeout: cfg.WebhookTimeout,
		Workers: 2,
		Logger:  logger,
		Metrics: appMetrics,
	})

	manager := rooms.NewManager(store, rooms.Options{
		RoomTTL:        cfg.RoomTTL,
		EmptyRoomGrace: cfg.EmptyRoomGrace,
		RevocationTTL:  cfg.RevocationTTL,
		MaxPendingICE:  cfg.MaxPendingICE,
		Publisher:      dispatcher,
		Logger:         logger,
		Metrics:        appMetrics,
	})

	var broker rooms.Broker
	var brokerCancel context.CancelFunc
	if cfg.RedisURL != "" {
		redisBroker, brokerErr := rooms.NewRedisBroker(ctx, cfg.RedisURL, logger)
		if brokerErr != nil {
			return brokerErr
		}
		broker = redisBroker
	}

	iceConfig := webrtc.ICEConfig{
		STUNURLs:         cfg.STUNURLs,
		TURNURLs:         cfg.TURNURLs,
		TURNUsername:     cfg.TURNUsername,
		TURNCredential:   cfg.TURNCredential,
		TURNSharedSecret: cfg.TURNSharedSecret,
		TURNTTL:          cfg.TURNTTL,
	}
	hub := signaling.NewHub(cfg, manager, verifier, iceConfig, broker, logger, appMetrics)

	if redisBroker, ok := broker.(*rooms.RedisBroker); ok {
		brokerCtx, cancel := context.WithCancel(context.Background())
		brokerCancel = cancel
		go redisBroker.Listen(brokerCtx, hub.DeliverBrokerEvent)
	}

	api := httpapi.New(cfg, hub, manager, logger, appMetrics)
	httpServer := &http.Server{
		Addr:              cfg.Addr(),
		Handler:           api.Handler(),
		ReadHeaderTimeout: cfg.HTTPReadHeaderTimeout,
		IdleTimeout:       120 * time.Second,
	}

	cleanupCtx, cleanupCancel := context.WithCancel(context.Background())
	defer cleanupCancel()
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-cleanupCtx.Done():
				return
			case <-ticker.C:
				closed := hub.CleanupExpired()
				if closed > 0 {
					logger.Info("cleaned up expired interview rooms", "count", closed)
				}
			}
		}
	}()

	errCh := make(chan error, 1)
	go func() {
		logger.Info("video server listening", "addr", cfg.Addr(), "environment", cfg.Environment, "store", storeName(cfg))
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	select {
	case <-ctx.Done():
		logger.Info("shutdown signal received")
	case err := <-errCh:
		cleanupCancel()
		return err
	}

	cleanupCancel()
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer shutdownCancel()

	hub.Shutdown()
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		logger.Warn("http server shutdown error", "error", err)
	}
	if brokerCancel != nil {
		brokerCancel()
	}
	if broker != nil {
		if err := broker.Close(); err != nil {
			logger.Warn("close broker failed", "error", err)
		}
	}
	if err := dispatcher.Shutdown(shutdownCtx); err != nil {
		logger.Warn("webhook dispatcher shutdown timed out", "error", err)
	}
	logger.Info("video server stopped")

	return nil
}

func newStore(ctx context.Context, cfg config.Config) (rooms.Store, error) {
	if strings.TrimSpace(cfg.RedisURL) == "" {
		return rooms.NewMemoryStore(), nil
	}
	connectCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	return rooms.NewRedisStore(connectCtx, cfg.RedisURL)
}

func storeName(cfg config.Config) string {
	if cfg.RedisURL != "" {
		return "redis"
	}

	return "memory"
}

func newLogger(cfg config.Config) *slog.Logger {
	level := slog.LevelInfo
	switch strings.ToLower(cfg.LogLevel) {
	case "debug":
		level = slog.LevelDebug
	case "warn", "warning":
		level = slog.LevelWarn
	case "error":
		level = slog.LevelError
	}
	options := &slog.HandlerOptions{Level: level}
	if strings.EqualFold(cfg.Environment, "production") {
		return slog.New(slog.NewJSONHandler(os.Stdout, options))
	}

	return slog.New(slog.NewTextHandler(os.Stdout, options))
}

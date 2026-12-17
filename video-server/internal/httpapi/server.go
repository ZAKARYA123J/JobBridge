package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jobbridge/video-server/internal/config"
	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/middleware"
	"github.com/jobbridge/video-server/internal/rooms"
	"github.com/jobbridge/video-server/internal/signaling"
)

const serviceVersion = "1.0.0"

// Server wires the HTTP health, metrics, internal and WebSocket endpoints.
type Server struct {
	cfg       config.Config
	hub       *signaling.Hub
	manager   *rooms.Manager
	logger    *slog.Logger
	metrics   *metrics.Metrics
	startedAt time.Time
	handler   http.Handler
}

// New creates an HTTP API server.
func New(cfg config.Config, hub *signaling.Hub, manager *rooms.Manager, logger *slog.Logger, appMetrics *metrics.Metrics) *Server {
	if logger == nil {
		logger = slog.Default()
	}
	if appMetrics == nil {
		appMetrics = &metrics.Metrics{}
	}
	server := &Server{
		cfg:       cfg,
		hub:       hub,
		manager:   manager,
		logger:    logger,
		metrics:   appMetrics,
		startedAt: time.Now().UTC(),
	}
	server.handler = server.routes()

	return server
}

// Handler returns the composed HTTP handler.
func (s *Server) Handler() http.Handler {
	return s.handler
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /readyz", s.handleReady)
	mux.HandleFunc("GET /metrics", s.handleMetrics)
	mux.HandleFunc("/ws", s.hub.Handler())

	internalAuth := middleware.InternalAuth(s.cfg.WebhookSecret, 5*time.Minute, time.Now)
	mux.Handle("POST /internal/v1/interviews/{interviewID}/close", internalAuth(http.HandlerFunc(s.handleCloseInterview)))
	mux.Handle("POST /internal/v1/revoke-token", internalAuth(http.HandlerFunc(s.handleRevokeToken)))

	var handler http.Handler = mux
	handler = middleware.RequestLogger(s.logger)(handler)
	handler = middleware.Recover(s.logger)(handler)
	handler = middleware.SecurityHeaders(handler)

	return handler
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"service":     "jobbridge-video-server",
		"version":     serviceVersion,
		"instance_id": s.cfg.InstanceID,
		"time":        time.Now().UTC().Format(time.RFC3339),
		"connections": s.hub.ActiveConnections(),
		"uptime_s":    int64(time.Since(s.startedAt).Seconds()),
	})
}

func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	storeName := "memory"
	if s.cfg.RedisURL != "" {
		storeName = "redis"
	}
	if err := s.manager.Ping(ctx); err != nil {
		s.logger.Warn("readiness check failed", "error", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{
			"status": "not_ready",
			"checks": map[string]string{"store": "down"},
		})

		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "ready",
		"checks": map[string]string{"store": "ok"},
		"store":  storeName,
		"time":   time.Now().UTC().Format(time.RFC3339),
	})
}

func (s *Server) handleMetrics(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
	_, _ = io.WriteString(w, s.metrics.Render())
}

func (s *Server) handleCloseInterview(w http.ResponseWriter, r *http.Request) {
	interviewID, err := strconv.ParseInt(r.PathValue("interviewID"), 10, 64)
	if err != nil || interviewID <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid interview id"})

		return
	}
	var body struct {
		Reason string `json:"reason"`
	}
	if raw, _ := io.ReadAll(io.LimitReader(r.Body, 32*1024)); len(strings.TrimSpace(string(raw))) > 0 {
		if err := json.Unmarshal(raw, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})

			return
		}
	}
	reason := sanitizeReason(body.Reason, "closed")
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	closedRooms, err := s.hub.CloseInterviewRooms(ctx, interviewID, reason)
	if err != nil && !errors.Is(err, rooms.ErrRoomNotFound) {
		s.logger.Error("close interview failed", "interview_id", interviewID, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not close interview rooms"})

		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"data": map[string]any{
			"interview_id": interviewID,
			"closed_rooms": closedRooms,
			"reason":       reason,
		},
	})
}

func (s *Server) handleRevokeToken(w http.ResponseWriter, r *http.Request) {
	var body struct {
		JTI        string `json:"jti"`
		TTLSeconds int    `json:"ttl_seconds"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 32*1024)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})

		return
	}
	body.JTI = strings.TrimSpace(body.JTI)
	if body.JTI == "" || len(body.JTI) > 128 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "jti is required"})

		return
	}
	ttl := time.Duration(body.TTLSeconds) * time.Second
	if ttl <= 0 {
		ttl = time.Hour
	}
	if ttl > 7*24*time.Hour {
		ttl = 7 * 24 * time.Hour
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	if err := s.hub.RevokeToken(ctx, body.JTI, ttl); err != nil {
		s.logger.Error("revoke token failed", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not revoke token"})

		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": map[string]any{"revoked": true}})
}

func sanitizeReason(raw, fallback string) string {
	reason := strings.ToLower(strings.TrimSpace(raw))
	if reason == "" {
		return fallback
	}
	for _, ch := range reason {
		if (ch < 'a' || ch > 'z') && ch != '_' && ch != '-' {
			return fallback
		}
	}
	if len(reason) > 80 {
		reason = reason[:80]
	}

	return reason
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

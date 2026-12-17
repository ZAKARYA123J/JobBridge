package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds all runtime configuration for the video interview service.
type Config struct {
	Port                  string
	Environment           string
	InstanceID            string
	LogLevel              string
	JWT                   JWTConfig
	RedisURL              string
	STUNURLs              []string
	TURNURLs              []string
	TURNUsername          string
	TURNCredential        string
	TURNSharedSecret      string
	TURNTTL               time.Duration
	LaravelInternalURL    string
	WebhookSecret         string
	WebhookTimeout        time.Duration
	AllowedOrigins        []string
	RoomTTL               time.Duration
	EmptyRoomGrace        time.Duration
	RevocationTTL         time.Duration
	HeartbeatInterval     time.Duration
	AuthTimeout           time.Duration
	ReadTimeout           time.Duration
	WriteTimeout          time.Duration
	ShutdownTimeout       time.Duration
	HTTPReadHeaderTimeout time.Duration
	MaxConnections        int
	MaxConnectionsPerIP   int
	MaxMessageBytes       int64
	MaxChatMessageRunes   int
	MaxPendingICE         int
	MessageRatePerSecond  float64
	MessageRateBurst      int
	ChatRatePerSecond     float64
	ChatRateBurst         int
	MaxOfferBytes         int
}

// JWTConfig contains settings for validating Laravel-issued access tokens.
type JWTConfig struct {
	PublicKeyPath string
	Issuer        string
	Audience      string
	Leeway        time.Duration
}

// Load reads configuration from environment variables and applies safe defaults.
func Load() (Config, error) {
	loadDotEnvIfPresent()
	cfg := Config{
		Port:                  env("PORT", "8080"),
		Environment:           env("ENVIRONMENT", "development"),
		InstanceID:            env("INSTANCE_ID", ""),
		LogLevel:              env("LOG_LEVEL", "info"),
		RedisURL:              strings.TrimSpace(os.Getenv("REDIS_URL")),
		STUNURLs:              splitCSV(env("STUN_URL", "stun:stun.l.google.com:19302")),
		TURNURLs:              splitCSV(os.Getenv("TURN_URL")),
		TURNUsername:          os.Getenv("TURN_USERNAME"),
		TURNCredential:        os.Getenv("TURN_CREDENTIAL"),
		TURNSharedSecret:      os.Getenv("TURN_SHARED_SECRET"),
		TURNTTL:               envDuration("TURN_TTL", 4*time.Hour),
		LaravelInternalURL:    strings.TrimRight(strings.TrimSpace(os.Getenv("LARAVEL_INTERNAL_URL")), "/"),
		WebhookSecret:         os.Getenv("LARAVEL_WEBHOOK_SECRET"),
		WebhookTimeout:        envDuration("WEBHOOK_TIMEOUT", 5*time.Second),
		AllowedOrigins:        splitCSV(firstNonEmpty(os.Getenv("ALLOWED_ORIGINS"), "http://localhost:5173,http://127.0.0.1:5173")),
		RoomTTL:               envDuration("ROOM_TTL", 2*time.Hour),
		EmptyRoomGrace:        envDuration("EMPTY_ROOM_GRACE", 2*time.Minute),
		RevocationTTL:         envDuration("REVOCATION_TTL", 24*time.Hour),
		HeartbeatInterval:     envDuration("HEARTBEAT_INTERVAL", 20*time.Second),
		AuthTimeout:           envDuration("AUTH_TIMEOUT", 10*time.Second),
		ReadTimeout:           envDuration("READ_TIMEOUT", 60*time.Second),
		WriteTimeout:          envDuration("WRITE_TIMEOUT", 10*time.Second),
		ShutdownTimeout:       envDuration("SHUTDOWN_TIMEOUT", 15*time.Second),
		HTTPReadHeaderTimeout: envDuration("HTTP_READ_HEADER_TIMEOUT", 5*time.Second),
		MaxConnections:        envInt("MAX_CONNECTIONS", 1000),
		MaxConnectionsPerIP:   envInt("MAX_CONNECTIONS_PER_IP", 10),
		MaxMessageBytes:       int64(envInt("MAX_MESSAGE_BYTES", 262144)),
		MaxChatMessageRunes:   envInt("MAX_CHAT_MESSAGE_RUNES", 2000),
		MaxPendingICE:         envInt("MAX_PENDING_ICE", 100),
		MessageRatePerSecond:  envFloat("MESSAGE_RATE_PER_SECOND", 50),
		MessageRateBurst:      envInt("MESSAGE_RATE_BURST", 100),
		ChatRatePerSecond:     envFloat("CHAT_RATE_PER_SECOND", 5),
		ChatRateBurst:         envInt("CHAT_RATE_BURST", 10),
		MaxOfferBytes:         envInt("MAX_OFFER_BYTES", 200000),
		JWT: JWTConfig{
			PublicKeyPath: env("JWT_PUBLIC_KEY_PATH", "./keys/public.pem"),
			Issuer:        env("JWT_ISSUER", "jobbridge-video"),
			Audience:      env("JWT_AUDIENCE", "jobbridge-video"),
			Leeway:        envDuration("JWT_LEEWAY", 5*time.Second),
		},
	}

	if cfg.InstanceID == "" {
		hostname, err := os.Hostname()
		if err != nil || hostname == "" {
			hostname = "video-server"
		}
		cfg.InstanceID = fmt.Sprintf("%s-%d", hostname, os.Getpid())
	}

	if cfg.Port == "" {
		return Config{}, fmt.Errorf("PORT must not be empty")
	}
	if cfg.MaxConnections <= 0 || cfg.MaxConnectionsPerIP <= 0 {
		return Config{}, fmt.Errorf("connection limits must be positive")
	}
	if cfg.MaxMessageBytes < 4096 {
		return Config{}, fmt.Errorf("MAX_MESSAGE_BYTES must be at least 4096")
	}
	if cfg.MaxChatMessageRunes < 1 || cfg.MaxChatMessageRunes > 10000 {
		return Config{}, fmt.Errorf("MAX_CHAT_MESSAGE_RUNES must be between 1 and 10000")
	}
	if cfg.RoomTTL <= 0 || cfg.EmptyRoomGrace <= 0 {
		return Config{}, fmt.Errorf("room TTL and empty room grace must be positive")
	}
	if cfg.HeartbeatInterval <= 0 || cfg.AuthTimeout <= 0 || cfg.ReadTimeout <= 0 {
		return Config{}, fmt.Errorf("heartbeat, auth and read timeouts must be positive")
	}
	if cfg.MaxPendingICE < 1 {
		cfg.MaxPendingICE = 1
	}

	return cfg, nil
}

// Addr returns the listen address for the HTTP server.
func (c Config) Addr() string {
	return ":" + c.Port
}

func env(key, fallback string) string {
	if value, ok := os.LookupEnv(key); ok && strings.TrimSpace(value) != "" {
		return strings.TrimSpace(value)
	}

	return fallback
}

func envInt(key string, fallback int) int {
	raw, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback
	}
	value, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil {
		return fallback
	}

	return value
}

func envFloat(key string, fallback float64) float64 {
	raw, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback
	}
	value, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
	if err != nil {
		return fallback
	}

	return value
}

func envDuration(key string, fallback time.Duration) time.Duration {
	raw, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback
	}
	value, err := time.ParseDuration(strings.TrimSpace(raw))
	if err != nil {
		return fallback
	}

	return value
}

func splitCSV(raw string) []string {
	parts := strings.Split(raw, ",")
	result := make([]string, 0, len(parts))
	for _, part := range parts {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			result = append(result, trimmed)
		}
	}

	return result
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if strings.TrimSpace(value) != "" {
			return value
		}
	}

	return ""
}

package middleware

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"runtime/debug"
	"strconv"
	"time"

	"github.com/jobbridge/video-server/internal/signature"
)

const maxInternalBodyBytes = 1 << 20

// InternalAuth verifies HMAC-signed Laravel internal requests.
func InternalAuth(secret string, tolerance time.Duration, now func() time.Time) func(http.Handler) http.Handler {
	if now == nil {
		now = time.Now
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if secret == "" {
				writeError(w, http.StatusServiceUnavailable, "internal API is not configured")

				return
			}
			rawBody, err := io.ReadAll(io.LimitReader(r.Body, maxInternalBodyBytes+1))
			if err != nil {
				writeError(w, http.StatusBadRequest, "could not read request body")

				return
			}
			if len(rawBody) > maxInternalBodyBytes {
				writeError(w, http.StatusRequestEntityTooLarge, "request body is too large")

				return
			}
			r.Body = io.NopCloser(bytes.NewReader(rawBody))

			timestampRaw := r.Header.Get(signature.HeaderTimestamp)
			timestamp, err := strconv.ParseInt(timestampRaw, 10, 64)
			if err != nil {
				writeError(w, http.StatusUnauthorized, "invalid request signature")

				return
			}
			provided := r.Header.Get(signature.HeaderSignature)
			if !signature.Verify(secret, timestamp, r.Method, r.URL.Path, rawBody, provided, tolerance, now()) {
				writeError(w, http.StatusUnauthorized, "invalid request signature")

				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// Recover converts panics into JSON 500 responses.
func Recover(logger *slog.Logger) func(http.Handler) http.Handler {
	if logger == nil {
		logger = slog.Default()
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if recovered := recover(); recovered != nil {
					logger.Error("http handler panic", "panic", recovered, "stack", string(debug.Stack()))
					writeError(w, http.StatusInternalServerError, "internal server error")
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}

// RequestLogger logs method, path, status and duration without query strings.
func RequestLogger(logger *slog.Logger) func(http.Handler) http.Handler {
	if logger == nil {
		logger = slog.Default()
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(recorder, r)
			logger.Info("http request",
				"method", r.Method,
				"path", r.URL.Path,
				"status", recorder.status,
				"duration_ms", time.Since(start).Milliseconds(),
			)
		})
	}
}

// SecurityHeaders adds conservative browser security headers to HTTP responses.
func SecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

func (r *statusRecorder) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	hijacker, ok := r.ResponseWriter.(http.Hijacker)
	if !ok {
		return nil, nil, fmt.Errorf("response writer does not support hijacking")
	}
	conn, readWriter, err := hijacker.Hijack()
	if err == nil {
		r.status = http.StatusSwitchingProtocols
	}

	return conn, readWriter, err
}

func (r *statusRecorder) Flush() {
	if flusher, ok := r.ResponseWriter.(http.Flusher); ok {
		flusher.Flush()
	}
}

func (r *statusRecorder) Unwrap() http.ResponseWriter {
	return r.ResponseWriter
}

func writeError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

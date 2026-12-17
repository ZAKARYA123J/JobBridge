package tests

import (
	"bytes"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/config"
	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/httpapi"
	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/protocol"
	"github.com/jobbridge/video-server/internal/rooms"
	"github.com/jobbridge/video-server/internal/signaling"
	"github.com/jobbridge/video-server/internal/signature"
	"github.com/jobbridge/video-server/internal/webrtc"
)

var (
	keyOnce sync.Once
	testKey *rsa.PrivateKey
)

func rsaKey(t *testing.T) *rsa.PrivateKey {
	t.Helper()
	keyOnce.Do(func() {
		key, err := rsa.GenerateKey(rand.Reader, 2048)
		if err != nil {
			panic(err)
		}
		testKey = key
	})

	return testKey
}

func publicKeyPEM(t *testing.T, key *rsa.PrivateKey) []byte {
	t.Helper()
	der, err := x509.MarshalPKIXPublicKey(&key.PublicKey)
	if err != nil {
		t.Fatal(err)
	}

	return pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: der})
}

type capturePublisher struct {
	mu     sync.Mutex
	events []events.Event
}

func (p *capturePublisher) Publish(event events.Event) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.events = append(p.events, event)
}

func (p *capturePublisher) list() []events.Event {
	p.mu.Lock()
	defer p.mu.Unlock()

	return append([]events.Event(nil), p.events...)
}

func (p *capturePublisher) count(eventType string) int {
	count := 0
	for _, event := range p.list() {
		if event.Type == eventType {
			count++
		}
	}

	return count
}

func (p *capturePublisher) find(eventType string) *events.Event {
	for _, event := range p.list() {
		if event.Type == eventType {
			copyEvent := event

			return &copyEvent
		}
	}

	return nil
}

type testRig struct {
	t         *testing.T
	cfg       config.Config
	key       *rsa.PrivateKey
	store     *rooms.MemoryStore
	manager   *rooms.Manager
	hub       *signaling.Hub
	publisher *capturePublisher
	server    *httptest.Server
	metrics   *metrics.Metrics
}

func defaultTestConfig() config.Config {
	return config.Config{
		Port:                  "0",
		Environment:           "test",
		InstanceID:            "test-instance",
		LogLevel:              "error",
		AllowedOrigins:        []string{"http://localhost:5173"},
		RoomTTL:               time.Hour,
		EmptyRoomGrace:        time.Minute,
		RevocationTTL:         time.Hour,
		HeartbeatInterval:     1500 * time.Millisecond,
		AuthTimeout:           time.Second,
		ReadTimeout:           10 * time.Second,
		WriteTimeout:          time.Second,
		ShutdownTimeout:       2 * time.Second,
		HTTPReadHeaderTimeout: time.Second,
		MaxConnections:        100,
		MaxConnectionsPerIP:   20,
		MaxMessageBytes:       262144,
		MaxChatMessageRunes:   500,
		MaxPendingICE:         50,
		MessageRatePerSecond:  1000,
		MessageRateBurst:      1000,
		ChatRatePerSecond:     100,
		ChatRateBurst:         100,
		MaxOfferBytes:         200000,
		STUNURLs:              []string{"stun:stun.l.google.com:19302"},
		TURNURLs:              []string{"turn:turn.example.test:3478"},
		TURNSharedSecret:      "turn-secret",
		TURNTTL:               time.Hour,
		JWT: config.JWTConfig{
			Issuer:   "jobbridge-video",
			Audience: "jobbridge-video",
			Leeway:   5 * time.Second,
		},
		WebhookSecret:  "test-internal-secret",
		WebhookTimeout: time.Second,
	}
}

func newRig(t *testing.T, mutate func(*config.Config)) *testRig {
	t.Helper()
	cfg := defaultTestConfig()
	if mutate != nil {
		mutate(&cfg)
	}
	key := rsaKey(t)
	verifier := auth.NewVerifier(&key.PublicKey, cfg.JWT.Issuer, cfg.JWT.Audience, cfg.JWT.Leeway)
	store := rooms.NewMemoryStore()
	publisher := &capturePublisher{}
	appMetrics := &metrics.Metrics{}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	manager := rooms.NewManager(store, rooms.Options{
		RoomTTL:        cfg.RoomTTL,
		EmptyRoomGrace: cfg.EmptyRoomGrace,
		RevocationTTL:  cfg.RevocationTTL,
		MaxPendingICE:  cfg.MaxPendingICE,
		Publisher:      publisher,
		Logger:         logger,
		Metrics:        appMetrics,
	})
	iceConfig := webrtc.ICEConfig{
		STUNURLs:         cfg.STUNURLs,
		TURNURLs:         cfg.TURNURLs,
		TURNSharedSecret: cfg.TURNSharedSecret,
		TURNTTL:          cfg.TURNTTL,
	}
	hub := signaling.NewHub(cfg, manager, verifier, iceConfig, nil, logger, appMetrics)
	api := httpapi.New(cfg, hub, manager, logger, appMetrics)
	server := httptest.NewServer(api.Handler())
	t.Cleanup(func() {
		hub.Shutdown()
		server.Close()
		_ = store.Close()
	})

	return &testRig{
		t:         t,
		cfg:       cfg,
		key:       key,
		store:     store,
		manager:   manager,
		hub:       hub,
		publisher: publisher,
		server:    server,
		metrics:   appMetrics,
	}
}

func (r *testRig) wsURL() string {
	return "ws" + strings.TrimPrefix(r.server.URL, "http") + "/ws"
}

func (r *testRig) token(userID, interviewID int64, role, name, roomID string) string {
	return signToken(r.t, r.key, func(claims *auth.Claims) {
		claims.UserID = userID
		claims.InterviewID = interviewID
		claims.RoomID = roomID
		claims.Role = role
		claims.Name = name
		claims.Subject = itoa(userID)
	})
}

func signToken(t *testing.T, key *rsa.PrivateKey, mutate func(*auth.Claims)) string {
	t.Helper()
	now := time.Now()
	claims := auth.Claims{
		UserID:      10,
		InterviewID: 5,
		RoomID:      "interview-5",
		Role:        "candidate",
		Name:        "Test User",
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    "jobbridge-video",
			Audience:  jwt.ClaimStrings{"jobbridge-video"},
			Subject:   "10",
			ExpiresAt: jwt.NewNumericDate(now.Add(5 * time.Minute)),
			IssuedAt:  jwt.NewNumericDate(now),
			NotBefore: jwt.NewNumericDate(now.Add(-time.Second)),
			ID:        uuid.NewString(),
		},
	}
	if mutate != nil {
		mutate(&claims)
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodRS256, claims).SignedString(key)
	if err != nil {
		t.Fatal(err)
	}

	return signed
}

func itoa(value int64) string {
	return strconv.FormatInt(value, 10)
}

func signForTest(secret string, timestamp int64, method, path string, body []byte) string {
	return signature.Sign(secret, timestamp, method, path, body)
}

type wsPeer struct {
	t       *testing.T
	conn    *websocket.Conn
	pending []protocol.Message
}

func (r *testRig) dialRaw(origin string) (*websocket.Conn, *http.Response, error) {
	headers := http.Header{}
	if origin != "" {
		headers.Set("Origin", origin)
	}
	dialer := websocket.Dialer{HandshakeTimeout: 3 * time.Second}

	return dialer.Dial(r.wsURL(), headers)
}

func (r *testRig) dialAndAuth(token string) *wsPeer {
	r.t.Helper()
	conn, resp, err := r.dialRaw("")
	if err != nil {
		body := ""
		status := 0
		if resp != nil {
			status = resp.StatusCode
			raw, _ := io.ReadAll(resp.Body)
			body = string(raw)
		}
		r.t.Fatalf("dial websocket: %v status=%d body=%s", err, status, body)
	}
	peer := &wsPeer{t: r.t, conn: conn}
	peer.waitFor(protocol.EventConnect)
	peer.send(protocol.EventAuthenticate, protocol.AuthenticatePayload{Token: token})
	peer.waitFor(protocol.EventAuthenticated)

	return peer
}

func (p *wsPeer) send(event string, payload any) {
	p.t.Helper()
	msg, err := protocol.New(event, payload)
	if err != nil {
		p.t.Fatal(err)
	}
	// Client messages in production also include an id/timestamp; keep the same shape.
	if err := p.conn.SetWriteDeadline(time.Now().Add(2 * time.Second)); err != nil {
		p.t.Fatal(err)
	}
	if err := p.conn.WriteJSON(msg); err != nil {
		p.t.Fatalf("write %s: %v", event, err)
	}
}

func (p *wsPeer) sendRaw(raw []byte) {
	p.t.Helper()
	if err := p.conn.SetWriteDeadline(time.Now().Add(2 * time.Second)); err != nil {
		p.t.Fatal(err)
	}
	if err := p.conn.WriteMessage(websocket.TextMessage, raw); err != nil {
		p.t.Fatal(err)
	}
}

func (p *wsPeer) read() (protocol.Message, error) {
	_ = p.conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	_, data, err := p.conn.ReadMessage()
	if err != nil {
		return protocol.Message{}, err
	}
	var msg protocol.Message
	if err := json.Unmarshal(data, &msg); err != nil {
		return protocol.Message{}, err
	}

	return msg, nil
}

func (p *wsPeer) waitFor(event string) protocol.Message {
	p.t.Helper()
	for i, msg := range p.pending {
		if msg.Type == event {
			p.pending = append(p.pending[:i], p.pending[i+1:]...)

			return msg
		}
	}
	for i := 0; i < 20; i++ {
		msg, err := p.read()
		if err != nil {
			p.t.Fatalf("waiting for %s: %v", event, err)
		}
		if msg.Type == event {
			return msg
		}
		p.pending = append(p.pending, msg)
	}
	p.t.Fatalf("event %s not received", event)

	return protocol.Message{}
}

func (p *wsPeer) expectClose() error {
	p.t.Helper()
	_ = p.conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	_, _, err := p.conn.ReadMessage()
	if err == nil {
		p.t.Fatal("expected websocket close")
	}

	return err
}

func (p *wsPeer) close() {
	_ = p.conn.Close()
}

func decodePayload[T any](t *testing.T, msg protocol.Message) T {
	t.Helper()
	var payload T
	if err := json.Unmarshal(msg.Payload, &payload); err != nil {
		t.Fatalf("decode %s payload: %v", msg.Type, err)
	}

	return payload
}

func signedRequest(t *testing.T, method, fullURL, secret string, body []byte, timestamp int64, signatureOverride string) *http.Request {
	t.Helper()
	req, err := http.NewRequest(method, fullURL, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-JobBridge-Timestamp", itoa(timestamp))
	signatureHeader := signatureOverride
	if signatureHeader == "" {
		signatureHeader = signForTest(secret, timestamp, method, req.URL.Path, body)
	}
	req.Header.Set("X-JobBridge-Signature", signatureHeader)

	return req
}

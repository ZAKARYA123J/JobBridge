package tests

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/protocol"
	"github.com/jobbridge/video-server/internal/signature"
)

func TestHealthReadinessMetricsEndpoints(t *testing.T) {
	rig := newRig(t, nil)

	response, err := http.Get(rig.server.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("healthz status = %d", response.StatusCode)
	}
	var health map[string]any
	if err := json.NewDecoder(response.Body).Decode(&health); err != nil {
		t.Fatal(err)
	}
	if health["status"] != "ok" || health["service"] != "jobbridge-video-server" {
		t.Fatalf("unexpected health response: %+v", health)
	}

	response, err = http.Get(rig.server.URL + "/readyz")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("readyz status = %d", response.StatusCode)
	}
	var ready map[string]any
	if err := json.NewDecoder(response.Body).Decode(&ready); err != nil {
		t.Fatal(err)
	}
	if ready["status"] != "ready" || ready["store"] != "memory" {
		t.Fatalf("unexpected readiness response: %+v", ready)
	}

	response, err = http.Get(rig.server.URL + "/metrics")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, _ := io.ReadAll(response.Body)
	if response.StatusCode != http.StatusOK || !bytes.Contains(body, []byte("jobbridge_video_active_connections")) {
		t.Fatalf("unexpected metrics response status=%d body=%s", response.StatusCode, string(body))
	}

	response, err = http.Post(rig.server.URL+"/internal/v1/interviews/5/close", "application/json", bytes.NewReader([]byte(`{}`)))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unsigned internal request must be unauthorized, got %d", response.StatusCode)
	}
}

func TestInternalCloseInterviewRequiresSignatureAndClosesRoom(t *testing.T) {
	rig := newRig(t, nil)
	candidate := rig.dialAndAuth(rig.token(10, 5, "candidate", "Alice", "interview-5"))
	recruiter := rig.dialAndAuth(rig.token(20, 5, "recruiter", "Bob", "interview-5"))
	candidate.send(protocol.EventJoinRoom, map[string]any{})
	candidate.waitFor(protocol.EventRoomJoined)
	recruiter.send(protocol.EventJoinRoom, map[string]any{})
	recruiter.waitFor(protocol.EventRoomJoined)
	candidate.waitFor(protocol.EventRoomParticipantJoined)

	url := rig.server.URL + "/internal/v1/interviews/5/close"
	body := []byte(`{"reason":"cancelled"}`)

	// Wrong signature.
	badReq := signedRequest(t, http.MethodPost, url, rig.cfg.WebhookSecret, body, time.Now().Unix(), "sha256=deadbeef")
	client := &http.Client{Timeout: 3 * time.Second}
	response, err := client.Do(badReq)
	if err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("bad signature status = %d", response.StatusCode)
	}

	// Stale timestamp.
	staleReq := signedRequest(t, http.MethodPost, url, rig.cfg.WebhookSecret, body, time.Now().Add(-10*time.Minute).Unix(), "")
	response, err = client.Do(staleReq)
	if err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("stale timestamp status = %d", response.StatusCode)
	}

	// Valid signed request.
	validReq := signedRequest(t, http.MethodPost, url, rig.cfg.WebhookSecret, body, time.Now().Unix(), "")
	response, err = client.Do(validReq)
	if err != nil {
		t.Fatal(err)
	}
	var result struct {
		Data struct {
			InterviewID int64  `json:"interview_id"`
			ClosedRooms int    `json:"closed_rooms"`
			Reason      string `json:"reason"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if response.StatusCode != http.StatusOK || result.Data.ClosedRooms != 1 || result.Data.Reason != "cancelled" {
		t.Fatalf("unexpected close response status=%d payload=%+v", response.StatusCode, result)
	}

	candidateClosed := decodePayload[protocol.RoomClosedPayload](t, candidate.waitFor(protocol.EventRoomClosed))
	recruiterClosed := decodePayload[protocol.RoomClosedPayload](t, recruiter.waitFor(protocol.EventRoomClosed))
	if candidateClosed.Reason != "cancelled" || recruiterClosed.Reason != "cancelled" {
		t.Fatalf("unexpected room closed payloads: %+v / %+v", candidateClosed, recruiterClosed)
	}
	candidate.expectClose()
	recruiter.expectClose()
}

func TestInternalTokenRevocationDisconnectsClient(t *testing.T) {
	rig := newRig(t, nil)
	token := signToken(t, rig.key, func(claims *auth.Claims) {
		claims.UserID = 10
		claims.InterviewID = 5
		claims.RoomID = "interview-5"
		claims.Role = "candidate"
		claims.Subject = "10"
		claims.ID = "jti-to-revoke"
	})
	peer := rig.dialAndAuth(token)
	peer.send(protocol.EventJoinRoom, map[string]any{})
	peer.waitFor(protocol.EventRoomJoined)

	url := rig.server.URL + "/internal/v1/revoke-token"
	body := []byte(`{"jti":"jti-to-revoke","ttl_seconds":600}`)
	req := signedRequest(t, http.MethodPost, url, rig.cfg.WebhookSecret, body, time.Now().Unix(), "")
	response, err := (&http.Client{Timeout: 3 * time.Second}).Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("revoke endpoint status = %d", response.StatusCode)
	}

	disconnect := decodePayload[map[string]string](t, peer.waitFor(protocol.EventDisconnect))
	if disconnect["reason"] != "token_revoked" {
		t.Fatalf("expected token_revoked disconnect, got %+v", disconnect)
	}
	peer.expectClose()

	// New connections using the revoked token are rejected.
	conn, _, err := rig.dialRaw("")
	if err != nil {
		t.Fatal(err)
	}
	retry := &wsPeer{t: t, conn: conn}
	retry.waitFor(protocol.EventConnect)
	retry.send(protocol.EventAuthenticate, protocol.AuthenticatePayload{Token: token})
	failed := decodePayload[protocol.ErrorPayload](t, retry.waitFor(protocol.EventAuthenticationFailed))
	if failed.Code != "token_revoked" {
		t.Fatalf("expected token_revoked, got %+v", failed)
	}
	retry.expectClose()
}

func TestWebhookDispatcherSignsRequestsForLaravel(t *testing.T) {
	const secret = "webhook-test-secret"
	var received events.Event
	var signatureValid bool
	var eventHeader string
	var deliveryHeader string
	webhook := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		timestampRaw := r.Header.Get(signature.HeaderTimestamp)
		var timestamp int64
		_ = json.Unmarshal([]byte(timestampRaw), &timestamp)
		// Accept either numeric header parsing style.
		var parsed int64
		if timestamp == 0 {
			_, _ = fmtSscan(timestampRaw, &parsed)
			timestamp = parsed
		}
		signatureValid = signature.Verify(secret, timestamp, http.MethodPost, r.URL.Path, body, r.Header.Get(signature.HeaderSignature), time.Minute, time.Now())
		eventHeader = r.Header.Get(signature.HeaderEvent)
		deliveryHeader = r.Header.Get(signature.HeaderDelivery)
		_ = json.Unmarshal(body, &received)
		w.WriteHeader(http.StatusOK)
	}))
	defer webhook.Close()

	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	appMetrics := &metrics.Metrics{}
	dispatcher := events.NewDispatcher(events.DispatcherOptions{
		BaseURL:    webhook.URL,
		Secret:     secret,
		Timeout:    2 * time.Second,
		Workers:    1,
		MaxRetries: 1,
		Logger:     logger,
		Metrics:    appMetrics,
	})
	dispatcher.Publish(events.Event{
		EventID:     "evt-123",
		Type:        events.InterviewEnded,
		OccurredAt:  time.Now().UTC(),
		InterviewID: 5,
		RoomID:      "interview-5",
		Data:        map[string]any{"reason": "ended"},
	})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := dispatcher.Shutdown(ctx); err != nil {
		t.Fatalf("dispatcher shutdown: %v", err)
	}
	if !signatureValid {
		t.Fatal("webhook signature verification failed")
	}
	if received.EventID != "evt-123" || received.Type != events.InterviewEnded || received.InterviewID != 5 {
		t.Fatalf("unexpected webhook payload: %+v", received)
	}
	if eventHeader != events.InterviewEnded || deliveryHeader != "evt-123" {
		t.Fatalf("unexpected headers event=%q delivery=%q", eventHeader, deliveryHeader)
	}
	if appMetrics.WebhooksSent.Load() != 1 {
		t.Fatalf("expected webhooks sent metric 1, got %d", appMetrics.WebhooksSent.Load())
	}
}

func TestSignatureRejectsExpiredTimestampAndWrongMethod(t *testing.T) {
	body := []byte(`{"a":1}`)
	now := time.Now()
	old := now.Add(-10 * time.Minute).Unix()
	signedOld := signature.Sign("secret", old, "POST", "/internal/v1/interviews/1/close", body)
	if signature.Verify("secret", old, "POST", "/internal/v1/interviews/1/close", body, signedOld, 5*time.Minute, now) {
		t.Fatal("expected old timestamp to fail")
	}
	current := now.Unix()
	signed := signature.Sign("secret", current, "POST", "/path", body)
	if signature.Verify("secret", current, "PUT", "/path", body, signed, 5*time.Minute, now) {
		t.Fatal("expected method mismatch to fail")
	}
	if !signature.Verify("secret", current, "POST", "/path", body, signed, 5*time.Minute, now) {
		t.Fatal("expected valid signature to pass")
	}
}

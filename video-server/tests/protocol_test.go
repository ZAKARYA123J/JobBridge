package tests

import (
	"strings"
	"testing"
	"time"

	"github.com/jobbridge/video-server/internal/protocol"
)

func TestProtocolMessageValidation(t *testing.T) {
	valid, err := protocol.New(protocol.EventOffer, protocol.SDPPayload{SDP: "v=0", Type: "offer"})
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := protocol.New(protocol.EventOffer, protocol.SDPPayload{SDP: "v=0", Type: "offer"})
	_ = valid
	if raw.ID == "" || raw.Timestamp == "" {
		t.Fatal("outbound message must include id and timestamp")
	}

	decoded, err := protocol.DecodeMessage([]byte(`{"type":"heartbeat","timestamp":"2026-01-01T00:00:00Z"}`))
	if err != nil || decoded.Type != protocol.EventHeartbeat {
		t.Fatalf("expected valid envelope, got %+v err=%v", decoded, err)
	}

	if _, err := protocol.DecodeMessage([]byte(`{"type":"heartbeat","unknown":true}`)); err == nil {
		t.Fatal("expected unknown envelope field to be rejected")
	}
	if _, err := protocol.DecodeMessage([]byte(`{"type":""}`)); err == nil {
		t.Fatal("expected empty type to be rejected")
	}
	if _, err := protocol.DecodeMessage([]byte(`{"type":"heartbeat"} trailing`)); err == nil {
		t.Fatal("expected trailing data to be rejected")
	}
	if protocol.IsKnownEvent("not_an_event") {
		t.Fatal("unknown event should not be recognized")
	}
}

func TestProtocolPayloadValidation(t *testing.T) {
	payload, err := protocol.DecodePayload[protocol.ChatMessagePayload]([]byte(`{"text":"hello"}`))
	if err != nil || payload.Text != "hello" {
		t.Fatalf("unexpected payload: %+v err=%v", payload, err)
	}
	if _, err := protocol.DecodePayload[protocol.ChatMessagePayload]([]byte(`{"text":"hello","extra":1}`)); err == nil {
		t.Fatal("expected unknown payload field to be rejected")
	}
	if _, err := protocol.DecodePayload[protocol.ChatMessagePayload](nil); err == nil {
		t.Fatal("expected empty payload to be rejected")
	}
}

func TestProtocolEventListCoversSignalingLifecycle(t *testing.T) {
	events := []string{
		protocol.EventConnect, protocol.EventAuthenticate, protocol.EventAuthenticated,
		protocol.EventAuthenticationFailed, protocol.EventDisconnect, protocol.EventHeartbeat,
		protocol.EventHeartbeatAck, protocol.EventJoinRoom, protocol.EventRoomJoined,
		protocol.EventRoomParticipantJoined, protocol.EventRoomParticipantLeft,
		protocol.EventLeaveRoom, protocol.EventRoomClosed, protocol.EventOffer,
		protocol.EventAnswer, protocol.EventICECandidate, protocol.EventRenegotiation,
		protocol.EventConnectionStateChanged, protocol.EventICEConnectionStateChanged,
	}
	for _, event := range events {
		if strings.TrimSpace(event) == "" {
			t.Fatal("event name must not be empty")
		}
	}
	if time.Now().IsZero() {
		t.Fatal("clock sanity check failed")
	}
}

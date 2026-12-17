package tests

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/protocol"
)

func stringPtr(value string) *string { return &value }
func uint16Ptr(value uint16) *uint16 { return &value }

func TestWebSocketSignalingLifecycleOfferAnswerICEAndChat(t *testing.T) {
	rig := newRig(t, nil)
	candidateToken := rig.token(10, 5, "candidate", "Alice Candidate", "interview-5")
	recruiterToken := rig.token(20, 5, "recruiter", "Bob Recruiter", "interview-5")

	candidate := rig.dialAndAuth(candidateToken)
	candidate.send(protocol.EventJoinRoom, map[string]any{})
	joined := decodePayload[protocol.RoomJoinedPayload](t, candidate.waitFor(protocol.EventRoomJoined))
	if joined.Room.ID != "interview-5" || joined.Room.InterviewID != 5 || joined.Room.MaxParticipants != 2 {
		t.Fatalf("unexpected room info: %+v", joined.Room)
	}
	if len(joined.Participants) != 1 || joined.Participant.Role != "candidate" {
		t.Fatalf("unexpected participants: %+v", joined)
	}
	if len(joined.ICEServers) < 2 {
		t.Fatalf("expected STUN and TURN ICE servers, got %+v", joined.ICEServers)
	}

	// ICE sent before the recruiter joins must be buffered and flushed on join.
	candidate.send(protocol.EventICECandidate, protocol.ICEPayload{
		Candidate:     json.RawMessage(`"candidate:1 1 udp 2122260223 192.168.1.10 54400 typ host"`),
		SDPMid:        stringPtr("0"),
		SDPMLineIndex: uint16Ptr(0),
	})
	candidate.send(protocol.EventHeartbeat, map[string]any{})
	candidate.waitFor(protocol.EventHeartbeatAck)

	recruiter := rig.dialAndAuth(recruiterToken)
	recruiter.send(protocol.EventJoinRoom, map[string]any{})
	recruiterJoined := decodePayload[protocol.RoomJoinedPayload](t, recruiter.waitFor(protocol.EventRoomJoined))
	if len(recruiterJoined.Participants) != 2 {
		t.Fatalf("expected two participants, got %+v", recruiterJoined.Participants)
	}
	participantJoined := decodePayload[protocol.RoomParticipantJoinedPayload](t, candidate.waitFor(protocol.EventRoomParticipantJoined))
	if participantJoined.Participant.Role != "recruiter" || participantJoined.Reconnected {
		t.Fatalf("unexpected participant joined payload: %+v", participantJoined)
	}

	bufferedICE := decodePayload[protocol.RelayPayload](t, recruiter.waitFor(protocol.EventICECandidate))
	if bufferedICE.From.Role != "candidate" || bufferedICE.From.Name != "Alice Candidate" {
		t.Fatalf("unexpected buffered ICE sender: %+v", bufferedICE)
	}
	if !strings.Contains(string(bufferedICE.Candidate), "candidate:1") {
		t.Fatalf("unexpected buffered ICE candidate: %s", string(bufferedICE.Candidate))
	}

	// Offer / answer relay.
	recruiter.send(protocol.EventOffer, protocol.SDPPayload{SDP: "v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\n", Type: "offer"})
	offer := decodePayload[protocol.RelayPayload](t, candidate.waitFor(protocol.EventOffer))
	if offer.From.Role != "recruiter" || offer.Type != "offer" || !strings.Contains(offer.SDP, "v=0") {
		t.Fatalf("unexpected offer relay: %+v", offer)
	}
	candidate.send(protocol.EventAnswer, protocol.SDPPayload{SDP: "v=0\r\no=- 2 1 IN IP4 0.0.0.0\r\n", Type: "answer"})
	answer := decodePayload[protocol.RelayPayload](t, recruiter.waitFor(protocol.EventAnswer))
	if answer.From.Role != "candidate" || answer.Type != "answer" {
		t.Fatalf("unexpected answer relay: %+v", answer)
	}

	// Live ICE relay and state relay.
	candidate.send(protocol.EventICECandidate, protocol.ICEPayload{
		Candidate:     json.RawMessage(`"candidate:2 1 udp 2122260223 192.168.1.10 54401 typ host"`),
		SDPMid:        stringPtr("0"),
		SDPMLineIndex: uint16Ptr(0),
	})
	liveICE := decodePayload[protocol.RelayPayload](t, recruiter.waitFor(protocol.EventICECandidate))
	if liveICE.From.Role != "candidate" || !strings.Contains(string(liveICE.Candidate), "candidate:2") {
		t.Fatalf("unexpected live ICE: %+v", liveICE)
	}
	candidate.send(protocol.EventConnectionStateChanged, protocol.ConnectionStatePayload{State: "connected"})
	state := decodePayload[protocol.RelayPayload](t, recruiter.waitFor(protocol.EventConnectionStateChanged))
	if state.From.Role != "candidate" || state.State != "connected" {
		t.Fatalf("unexpected connection state relay: %+v", state)
	}
	candidate.send(protocol.EventRenegotiation, protocol.RenegotiationPayload{Reason: "screen_share_started"})
	renegotiation := decodePayload[protocol.RelayPayload](t, recruiter.waitFor(protocol.EventRenegotiation))
	if renegotiation.Reason != "screen_share_started" {
		t.Fatalf("unexpected renegotiation relay: %+v", renegotiation)
	}

	// In-call chat ordering and broadcast.
	candidate.send(protocol.EventChatMessage, protocol.ChatMessagePayload{Text: "  Hello recruiter  "})
	candidateChat := decodePayload[protocol.ChatMessageOutbound](t, candidate.waitFor(protocol.EventChatMessage))
	recruiterChat := decodePayload[protocol.ChatMessageOutbound](t, recruiter.waitFor(protocol.EventChatMessage))
	if candidateChat.Text != "Hello recruiter" || recruiterChat.Text != "Hello recruiter" {
		t.Fatalf("unexpected chat payloads: %+v / %+v", candidateChat, recruiterChat)
	}
	if candidateChat.MessageID != recruiterChat.MessageID || candidateChat.Sequence != 1 {
		t.Fatalf("chat messages must share id and start at sequence 1: %+v / %+v", candidateChat, recruiterChat)
	}
	recruiter.send(protocol.EventChatMessage, protocol.ChatMessagePayload{Text: "Hi Alice"})
	secondRecruiter := decodePayload[protocol.ChatMessageOutbound](t, recruiter.waitFor(protocol.EventChatMessage))
	secondCandidate := decodePayload[protocol.ChatMessageOutbound](t, candidate.waitFor(protocol.EventChatMessage))
	if secondRecruiter.Sequence != 2 || secondCandidate.Sequence != 2 || secondCandidate.From.Role != "recruiter" {
		t.Fatalf("unexpected second chat message: %+v / %+v", secondRecruiter, secondCandidate)
	}

	// Validation errors.
	candidate.send(protocol.EventChatMessage, protocol.ChatMessagePayload{Text: strings.Repeat("a", 501)})
	tooLong := decodePayload[protocol.ErrorPayload](t, candidate.waitFor(protocol.EventError))
	if tooLong.Code != "message_too_long" {
		t.Fatalf("expected message_too_long, got %+v", tooLong)
	}
	candidate.send(protocol.EventEndInterview, protocol.EndInterviewPayload{})
	forbidden := decodePayload[protocol.ErrorPayload](t, candidate.waitFor(protocol.EventError))
	if forbidden.Code != "forbidden" {
		t.Fatalf("expected candidate end_interview forbidden, got %+v", forbidden)
	}

	// Recruiter ends the interview: both clients receive room_closed and disconnect.
	recruiter.send(protocol.EventEndInterview, protocol.EndInterviewPayload{Reason: "completed"})
	candidateClosed := decodePayload[protocol.RoomClosedPayload](t, candidate.waitFor(protocol.EventRoomClosed))
	recruiterClosed := decodePayload[protocol.RoomClosedPayload](t, recruiter.waitFor(protocol.EventRoomClosed))
	if candidateClosed.Reason != "completed" || recruiterClosed.RoomID != "interview-5" {
		t.Fatalf("unexpected room closed payloads: %+v / %+v", candidateClosed, recruiterClosed)
	}
	candidate.expectClose()
	recruiter.expectClose()

	if rig.publisher.count(events.InterviewStarted) != 1 {
		t.Fatalf("expected one interview.started event, got %+v", rig.publisher.list())
	}
	if rig.publisher.count(events.ParticipantJoined) < 2 {
		t.Fatalf("expected participant.joined events, got %+v", rig.publisher.list())
	}
	if rig.publisher.count(events.InterviewEnded) != 1 {
		t.Fatalf("expected one interview.ended event, got %+v", rig.publisher.list())
	}
}

func TestWebSocketLeaveAndReconnectPresence(t *testing.T) {
	rig := newRig(t, nil)
	candidate := rig.dialAndAuth(rig.token(10, 5, "candidate", "Alice", "interview-5"))
	recruiter := rig.dialAndAuth(rig.token(20, 5, "recruiter", "Bob", "interview-5"))
	candidate.send(protocol.EventJoinRoom, map[string]any{})
	candidate.waitFor(protocol.EventRoomJoined)
	recruiter.send(protocol.EventJoinRoom, map[string]any{})
	recruiter.waitFor(protocol.EventRoomJoined)
	candidate.waitFor(protocol.EventRoomParticipantJoined)

	candidate.send(protocol.EventLeaveRoom, map[string]any{})
	left := decodePayload[protocol.RoomParticipantLeftPayload](t, recruiter.waitFor(protocol.EventRoomParticipantLeft))
	if left.Participant.Role != "candidate" || left.Participant.Connected || left.Reason != "left" {
		t.Fatalf("unexpected participant left payload: %+v", left)
	}

	// Reconnect with a fresh token and old connection still open -> replaces old.
	freshToken := rig.token(10, 5, "candidate", "Alice", "interview-5")
	reconnected := rig.dialAndAuth(freshToken)
	reconnected.send(protocol.EventJoinRoom, map[string]any{})
	rejoined := decodePayload[protocol.RoomJoinedPayload](t, reconnected.waitFor(protocol.EventRoomJoined))
	if len(rejoined.Participants) != 2 {
		t.Fatalf("expected candidate + recruiter after reconnect, got %+v", rejoined.Participants)
	}
	recruiterJoinedAgain := decodePayload[protocol.RoomParticipantJoinedPayload](t, recruiter.waitFor(protocol.EventRoomParticipantJoined))
	if !recruiterJoinedAgain.Reconnected || recruiterJoinedAgain.Participant.Role != "candidate" {
		t.Fatalf("expected reconnected participant event, got %+v", recruiterJoinedAgain)
	}
	candidate.expectClose()

	// Disconnect ungracefully should notify peer.
	reconnected.close()
	disconnected := decodePayload[protocol.RoomParticipantLeftPayload](t, recruiter.waitFor(protocol.EventRoomParticipantLeft))
	if disconnected.Reason != "disconnected" {
		t.Fatalf("expected disconnected reason, got %+v", disconnected)
	}
}

func TestWebSocketAuthenticationAndInputSecurity(t *testing.T) {
	rig := newRig(t, nil)

	// Invalid token.
	conn, _, err := rig.dialRaw("")
	if err != nil {
		t.Fatal(err)
	}
	peer := &wsPeer{t: t, conn: conn}
	peer.waitFor(protocol.EventConnect)
	peer.send(protocol.EventAuthenticate, protocol.AuthenticatePayload{Token: "not-a-jwt"})
	failed := decodePayload[protocol.ErrorPayload](t, peer.waitFor(protocol.EventAuthenticationFailed))
	if failed.Code != "invalid_token" {
		t.Fatalf("expected invalid_token, got %+v", failed)
	}
	peer.expectClose()

	// Expired token.
	expiredToken := signToken(t, rig.key, func(claims *auth.Claims) {
		claims.UserID = 10
		claims.InterviewID = 5
		claims.RoomID = "interview-5"
		claims.Role = "candidate"
		claims.Subject = "10"
		claims.ExpiresAt = jwtExpiry(-2 * time.Minute)
		claims.IssuedAt = jwtExpiry(-3 * time.Minute)
		claims.NotBefore = jwtExpiry(-3 * time.Minute)
	})
	conn, _, err = rig.dialRaw("")
	if err != nil {
		t.Fatal(err)
	}
	peer = &wsPeer{t: t, conn: conn}
	peer.waitFor(protocol.EventConnect)
	peer.send(protocol.EventAuthenticate, protocol.AuthenticatePayload{Token: expiredToken})
	expired := decodePayload[protocol.ErrorPayload](t, peer.waitFor(protocol.EventAuthenticationFailed))
	if expired.Code != "invalid_token" {
		t.Fatalf("expected invalid_token for expired token, got %+v", expired)
	}
	peer.expectClose()

	// Messages before authentication and malformed payloads.
	conn, _, err = rig.dialRaw("")
	if err != nil {
		t.Fatal(err)
	}
	peer = &wsPeer{t: t, conn: conn}
	peer.waitFor(protocol.EventConnect)
	peer.send(protocol.EventJoinRoom, map[string]any{})
	unauth := decodePayload[protocol.ErrorPayload](t, peer.waitFor(protocol.EventError))
	if unauth.Code != "not_authenticated" {
		t.Fatalf("expected not_authenticated, got %+v", unauth)
	}
	peer.sendRaw([]byte(`{"type":`))
	malformed := decodePayload[protocol.ErrorPayload](t, peer.waitFor(protocol.EventError))
	if malformed.Code != "invalid_message" {
		t.Fatalf("expected invalid_message, got %+v", malformed)
	}
	peer.sendRaw([]byte(`{"type":"unknown_event","timestamp":"2026-01-01T00:00:00Z"}`))
	unknown := decodePayload[protocol.ErrorPayload](t, peer.waitFor(protocol.EventError))
	if unknown.Code != "unknown_event" {
		t.Fatalf("expected unknown_event, got %+v", unknown)
	}
	peer.send(protocol.EventHeartbeat, map[string]any{})
	peer.waitFor(protocol.EventHeartbeatAck)
	peer.close()

	// Origin validation.
	_, resp, err := rig.dialRaw("https://evil.example")
	if err == nil || resp == nil || resp.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 for disallowed origin, err=%v resp=%v", err, resp)
	}
	allowedConn, _, err := rig.dialRaw("http://localhost:5173")
	if err != nil {
		t.Fatalf("allowed origin should connect: %v", err)
	}
	_ = allowedConn.Close()
}

func TestWebSocketDuplicateConnectionAndRoomAuthorization(t *testing.T) {
	rig := newRig(t, nil)
	token := rig.token(10, 5, "candidate", "Alice", "interview-5")
	first := rig.dialAndAuth(token)
	first.send(protocol.EventJoinRoom, map[string]any{})
	first.waitFor(protocol.EventRoomJoined)

	second := rig.dialAndAuth(token)
	// Never trust a room_id supplied by the client.
	second.send(protocol.EventJoinRoom, map[string]string{"room_id": "interview-999"})
	invalid := decodePayload[protocol.ErrorPayload](t, second.waitFor(protocol.EventError))
	if invalid.Code != "invalid_payload" {
		t.Fatalf("expected invalid_payload for room_id override, got %+v", invalid)
	}
	second.send(protocol.EventJoinRoom, map[string]any{})
	second.waitFor(protocol.EventRoomJoined)
	disconnect := decodePayload[map[string]string](t, first.waitFor(protocol.EventDisconnect))
	if disconnect["reason"] != "superseded" {
		t.Fatalf("expected superseded disconnect, got %+v", disconnect)
	}
	first.expectClose()

	// Another candidate cannot take over the same candidate role/room.
	otherCandidate := rig.dialAndAuth(rig.token(99, 5, "candidate", "Mallory", "interview-5"))
	otherCandidate.send(protocol.EventJoinRoom, map[string]any{})
	forbidden := decodePayload[protocol.ErrorPayload](t, otherCandidate.waitFor(protocol.EventError))
	if forbidden.Code != "forbidden" {
		t.Fatalf("expected forbidden for another candidate, got %+v", forbidden)
	}
	otherCandidate.close()

	// Recruiter can still join the same room.
	recruiter := rig.dialAndAuth(rig.token(20, 5, "recruiter", "Bob", "interview-5"))
	recruiter.send(protocol.EventJoinRoom, map[string]any{})
	recruiter.waitFor(protocol.EventRoomJoined)
	second.waitFor(protocol.EventRoomParticipantJoined)
	second.close()
	recruiter.close()
}

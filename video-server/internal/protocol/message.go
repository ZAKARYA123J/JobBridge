package protocol

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"time"

	"github.com/google/uuid"
)

// Event types for the browser <-> Go signaling protocol.
const (
	EventConnect                   = "connect"
	EventAuthenticate              = "authenticate"
	EventAuthenticated             = "authenticated"
	EventAuthenticationFailed      = "authentication_failed"
	EventDisconnect                = "disconnect"
	EventHeartbeat                 = "heartbeat"
	EventHeartbeatAck              = "heartbeat_ack"
	EventJoinRoom                  = "join_room"
	EventRoomJoined                = "room_joined"
	EventRoomParticipantJoined     = "room_participant_joined"
	EventRoomParticipantLeft       = "room_participant_left"
	EventLeaveRoom                 = "leave_room"
	EventRoomClosed                = "room_closed"
	EventOffer                     = "offer"
	EventAnswer                    = "answer"
	EventICECandidate              = "ice_candidate"
	EventRenegotiation             = "renegotiation"
	EventConnectionStateChanged    = "connection_state_changed"
	EventICEConnectionStateChanged = "ice_connection_state_changed"
	EventChatMessage               = "chat_message"
	EventEndInterview              = "end_interview"
	EventError                     = "error"
)

// Message is the structured envelope exchanged over WebSocket.
type Message struct {
	Type      string          `json:"type"`
	ID        string          `json:"id,omitempty"`
	Timestamp string          `json:"timestamp"`
	Payload   json.RawMessage `json:"payload,omitempty"`
}

// New builds an outbound message with a fresh ID and UTC timestamp.
func New(event string, payload any) (Message, error) {
	msg := Message{
		Type:      event,
		ID:        uuid.NewString(),
		Timestamp: time.Now().UTC().Format(time.RFC3339Nano),
	}
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return Message{}, fmt.Errorf("marshal payload: %w", err)
		}
		msg.Payload = raw
	}

	return msg, nil
}

// MustNew builds an outbound message and panics on serialization failure.
func MustNew(event string, payload any) Message {
	msg, err := New(event, payload)
	if err != nil {
		panic(err)
	}

	return msg
}

// DecodeMessage strictly decodes an incoming client envelope.
func DecodeMessage(data []byte) (Message, error) {
	var msg Message
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&msg); err != nil {
		return Message{}, fmt.Errorf("invalid message: %w", err)
	}
	if decoder.More() {
		return Message{}, errors.New("invalid message: unexpected trailing data")
	}
	if err := ensureEOF(decoder); err != nil {
		return Message{}, err
	}
	if msg.Type == "" {
		return Message{}, errors.New("invalid message: type is required")
	}
	if len(msg.Type) > 64 {
		return Message{}, errors.New("invalid message: type is too long")
	}
	if len(msg.ID) > 128 {
		return Message{}, errors.New("invalid message: id is too long")
	}

	return msg, nil
}

// DecodePayload strictly decodes a typed payload and rejects unknown fields.
func DecodePayload[T any](raw json.RawMessage) (T, error) {
	var payload T
	if len(bytes.TrimSpace(raw)) == 0 || string(bytes.TrimSpace(raw)) == "null" {
		return payload, errors.New("payload is required")
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&payload); err != nil {
		return payload, fmt.Errorf("invalid payload: %w", err)
	}
	if err := ensureEOF(decoder); err != nil {
		return payload, err
	}

	return payload, nil
}

func ensureEOF(decoder *json.Decoder) error {
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		if err == nil {
			return errors.New("invalid json: trailing data")
		}

		return fmt.Errorf("invalid json: %w", err)
	}

	return nil
}

// IsKnownEvent reports whether an incoming event type is part of the protocol.
func IsKnownEvent(event string) bool {
	switch event {
	case EventConnect, EventAuthenticate, EventHeartbeat, EventJoinRoom, EventLeaveRoom,
		EventOffer, EventAnswer, EventICECandidate, EventRenegotiation,
		EventConnectionStateChanged, EventICEConnectionStateChanged, EventChatMessage,
		EventEndInterview:
		return true
	default:
		return false
	}
}

// ParticipantSummary is the safe public view of a room participant.
type ParticipantSummary struct {
	UserID    int64  `json:"user_id"`
	Name      string `json:"name"`
	Role      string `json:"role"`
	Connected bool   `json:"connected"`
}

// RoomInfo is the safe public view of an interview room.
type RoomInfo struct {
	ID              string `json:"id"`
	InterviewID     int64  `json:"interview_id"`
	MaxParticipants int    `json:"max_participants"`
	ExpiresAt       string `json:"expires_at"`
}

// ICEServer describes one STUN/TURN server entry for RTCPeerConnection.
type ICEServer struct {
	URLs       []string `json:"urls"`
	Username   string   `json:"username,omitempty"`
	Credential string   `json:"credential,omitempty"`
}

// AuthenticatePayload is sent by clients as their first message.
type AuthenticatePayload struct {
	Token string `json:"token"`
}

// AuthenticatedPayload confirms authentication and returns ICE configuration.
type AuthenticatedPayload struct {
	User         ParticipantSummary `json:"user"`
	InterviewID  int64              `json:"interview_id"`
	RoomID       string             `json:"room_id"`
	ExpiresAt    string             `json:"expires_at"`
	ICEServers   []ICEServer        `json:"ice_servers"`
	ConnectionID string             `json:"connection_id"`
	HeartbeatMS  int64              `json:"heartbeat_interval_ms"`
}

// ErrorPayload is a non-fatal signaling error.
type ErrorPayload struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// RoomJoinedPayload is returned after joining an authorized room.
type RoomJoinedPayload struct {
	Room         RoomInfo             `json:"room"`
	Participant  ParticipantSummary   `json:"participant"`
	Participants []ParticipantSummary `json:"participants"`
	ICEServers   []ICEServer          `json:"ice_servers"`
}

// RoomParticipantJoinedPayload is broadcast to existing room peers.
type RoomParticipantJoinedPayload struct {
	Room        RoomInfo           `json:"room"`
	Participant ParticipantSummary `json:"participant"`
	Reconnected bool               `json:"reconnected"`
}

// RoomParticipantLeftPayload is broadcast when a peer leaves or disconnects.
type RoomParticipantLeftPayload struct {
	Room        RoomInfo           `json:"room"`
	Participant ParticipantSummary `json:"participant"`
	Reason      string             `json:"reason,omitempty"`
}

// RoomClosedPayload is broadcast when the room ends, expires, or is closed.
type RoomClosedPayload struct {
	RoomID string `json:"room_id"`
	Reason string `json:"reason"`
}

// SDPPayload carries offer/answer SDP.
type SDPPayload struct {
	SDP  string `json:"sdp"`
	Type string `json:"type,omitempty"`
}

// ICEPayload carries an ICE candidate (candidate may be null for end-of-candidates).
type ICEPayload struct {
	Candidate        json.RawMessage `json:"candidate"`
	SDPMid           *string         `json:"sdpMid,omitempty"`
	SDPMLineIndex    *uint16         `json:"sdpMLineIndex,omitempty"`
	UsernameFragment *string         `json:"usernameFragment,omitempty"`
}

// RenegotiationPayload requests renegotiation or reports a media change.
type RenegotiationPayload struct {
	Reason string `json:"reason,omitempty"`
}

// ConnectionStatePayload reports browser RTCPeerConnection state changes.
type ConnectionStatePayload struct {
	State string `json:"state"`
}

// ChatMessagePayload carries an in-call chat message.
type ChatMessagePayload struct {
	MessageID string `json:"message_id,omitempty"`
	Text      string `json:"text"`
}

// EndInterviewPayload requests ending the interview room.
type EndInterviewPayload struct {
	Reason string `json:"reason,omitempty"`
}

// RelayPayload is the server->client payload for relayed WebRTC signaling.
type RelayPayload struct {
	From             ParticipantSummary `json:"from"`
	SDP              string             `json:"sdp,omitempty"`
	Type             string             `json:"type,omitempty"`
	Candidate        json.RawMessage    `json:"candidate,omitempty"`
	SDPMid           *string            `json:"sdpMid,omitempty"`
	SDPMLineIndex    *uint16            `json:"sdpMLineIndex,omitempty"`
	UsernameFragment *string            `json:"usernameFragment,omitempty"`
	Reason           string             `json:"reason,omitempty"`
	State            string             `json:"state,omitempty"`
}

// ChatMessageOutbound is broadcast to every participant in the room.
type ChatMessageOutbound struct {
	MessageID string             `json:"message_id"`
	From      ParticipantSummary `json:"from"`
	Text      string             `json:"text"`
	Sequence  uint64             `json:"sequence"`
	SentAt    string             `json:"sent_at"`
}

// HeartbeatAckPayload acknowledges a client heartbeat.
type HeartbeatAckPayload struct {
	ServerTime string `json:"server_time"`
}

package events

import (
	"context"
	"time"
)

// Event types sent from Go to Laravel.
const (
	ParticipantJoined = "participant.joined"
	ParticipantLeft   = "participant.left"
	InterviewStarted  = "interview.started"
	InterviewEnded    = "interview.ended"
	ConnectionFailed  = "connection.failed"
)

// ParticipantRef is the participant subset included in webhook events.
type ParticipantRef struct {
	UserID int64  `json:"user_id"`
	Role   string `json:"role"`
	Name   string `json:"name"`
}

// Event is the signed payload delivered to Laravel's internal webhook.
type Event struct {
	EventID     string          `json:"event_id"`
	Type        string          `json:"type"`
	OccurredAt  time.Time       `json:"occurred_at"`
	InterviewID int64           `json:"interview_id"`
	RoomID      string          `json:"room_id"`
	Participant *ParticipantRef `json:"participant,omitempty"`
	Data        map[string]any  `json:"data,omitempty"`
}

// Publisher accepts events for asynchronous delivery.
type Publisher interface {
	Publish(event Event)
}

// NopPublisher discards events (useful for tests and local runs without Laravel).
type NopPublisher struct{}

// Publish implements Publisher.
func (NopPublisher) Publish(Event) {}

// ContextPublisher is implemented by publishers that can flush/shutdown gracefully.
type ContextPublisher interface {
	Publisher
	Shutdown(ctx context.Context) error
}

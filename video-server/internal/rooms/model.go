package rooms

import (
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// Role is an authorized interview participant role.
type Role string

const (
	RoleCandidate Role = "candidate"
	RoleRecruiter Role = "recruiter"
)

// MaxParticipants is the MVP room capacity (one candidate, one recruiter).
const MaxParticipants = 2

var (
	ErrRoomNotFound       = errors.New("room not found")
	ErrRoomClosed         = errors.New("room is closed")
	ErrRoomExpired        = errors.New("room has expired")
	ErrRoomFull           = errors.New("room is full")
	ErrForbidden          = errors.New("forbidden for this room")
	ErrInvalidRole        = errors.New("invalid participant role")
	ErrInterviewRevoked   = errors.New("interview has been revoked")
	ErrConnectionMismatch = errors.New("connection is no longer active")
)

// NormalizeRole validates and normalizes a role claim or token value.
func NormalizeRole(raw string) (Role, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case string(RoleCandidate):
		return RoleCandidate, true
	case string(RoleRecruiter):
		return RoleRecruiter, true
	default:
		return "", false
	}
}

// Participant is the persisted presence and connection state of a room member.
type Participant struct {
	UserID             int64     `json:"user_id"`
	Name               string    `json:"name"`
	Role               Role      `json:"role"`
	ConnectionID       string    `json:"connection_id,omitempty"`
	Connected          bool      `json:"connected"`
	ConnectionState    string    `json:"connection_state,omitempty"`
	ICEConnectionState string    `json:"ice_connection_state,omitempty"`
	JoinedAt           time.Time `json:"joined_at"`
	LastSeenAt         time.Time `json:"last_seen_at"`
}

// QueuedICE is a buffered ICE candidate waiting for the recipient to join.
type QueuedICE struct {
	From     Role            `json:"from"`
	Payload  json.RawMessage `json:"payload"`
	QueuedAt time.Time       `json:"queued_at"`
}

// Room holds the state of one interview room.
type Room struct {
	ID           string                `json:"id"`
	InterviewID  int64                 `json:"interview_id"`
	CreatedAt    time.Time             `json:"created_at"`
	ExpiresAt    time.Time             `json:"expires_at"`
	Participants map[Role]*Participant `json:"participants"`
	PendingICE   map[Role][]QueuedICE  `json:"pending_ice,omitempty"`
	ChatSequence uint64                `json:"chat_sequence"`
	Started      bool                  `json:"started"`
	StartedAt    *time.Time            `json:"started_at,omitempty"`
	Closed       bool                  `json:"closed"`
	ClosedAt     *time.Time            `json:"closed_at,omitempty"`
	EmptySince   *time.Time            `json:"empty_since,omitempty"`
}

// Clone returns a deep copy of the room safe for returning outside the store.
func (r *Room) Clone() *Room {
	if r == nil {
		return nil
	}
	raw, err := json.Marshal(r)
	if err != nil {
		return nil
	}
	var copyRoom Room
	if err := json.Unmarshal(raw, &copyRoom); err != nil {
		return nil
	}

	return &copyRoom
}

// Participant returns a copy of a participant by role.
func (r *Room) Participant(role Role) *Participant {
	if r == nil {
		return nil
	}
	participant, ok := r.Participants[role]
	if !ok || participant == nil {
		return nil
	}
	copyParticipant := *participant

	return &copyParticipant
}

// ParticipantsList returns deterministic participant copies ordered candidate then recruiter.
func (r *Room) ParticipantsList() []Participant {
	if r == nil {
		return nil
	}
	result := make([]Participant, 0, len(r.Participants))
	for _, role := range []Role{RoleCandidate, RoleRecruiter} {
		if participant, ok := r.Participants[role]; ok && participant != nil {
			result = append(result, *participant)
		}
	}

	return result
}

// ConnectedCount counts currently connected participants.
func (r *Room) ConnectedCount() int {
	if r == nil {
		return 0
	}
	count := 0
	for _, participant := range r.Participants {
		if participant != nil && participant.Connected {
			count++
		}
	}

	return count
}

// HasConnectedRole reports whether the given role is currently connected.
func (r *Room) HasConnectedRole(role Role) bool {
	if r == nil {
		return false
	}
	participant, ok := r.Participants[role]

	return ok && participant != nil && participant.Connected
}

// OtherRole returns the peer role for a two-participant room.
func OtherRole(role Role) Role {
	if role == RoleCandidate {
		return RoleRecruiter
	}

	return RoleCandidate
}

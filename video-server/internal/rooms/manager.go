package rooms

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"time"

	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/metrics"
)

// Options configures a room Manager.
type Options struct {
	RoomTTL        time.Duration
	EmptyRoomGrace time.Duration
	RevocationTTL  time.Duration
	MaxPendingICE  int
	Publisher      events.Publisher
	Logger         *slog.Logger
	Metrics        *metrics.Metrics
	Now            func() time.Time
}

// Manager owns room lifecycle, authorization checks and presence transitions.
type Manager struct {
	store          Store
	roomTTL        time.Duration
	emptyRoomGrace time.Duration
	revocationTTL  time.Duration
	maxPendingICE  int
	publisher      events.Publisher
	logger         *slog.Logger
	metrics        *metrics.Metrics
	now            func() time.Time
}

// JoinRequest is an authorized join operation derived strictly from verified JWT claims.
type JoinRequest struct {
	RoomID       string
	InterviewID  int64
	UserID       int64
	Name         string
	Role         Role
	ConnectionID string
}

// JoinResult describes a successful room join.
type JoinResult struct {
	Room                 *Room
	Participant          *Participant
	ReplacedConnectionID string
	InterviewStarted     bool
	Reconnected          bool
}

// NewManager creates a room manager.
func NewManager(store Store, options Options) *Manager {
	if options.RoomTTL <= 0 {
		options.RoomTTL = 2 * time.Hour
	}
	if options.EmptyRoomGrace <= 0 {
		options.EmptyRoomGrace = 2 * time.Minute
	}
	if options.RevocationTTL <= 0 {
		options.RevocationTTL = 24 * time.Hour
	}
	if options.MaxPendingICE <= 0 {
		options.MaxPendingICE = 100
	}
	if options.Publisher == nil {
		options.Publisher = events.NopPublisher{}
	}
	if options.Logger == nil {
		options.Logger = slog.Default()
	}
	if options.Now == nil {
		options.Now = time.Now
	}
	if options.Metrics == nil {
		options.Metrics = &metrics.Metrics{}
	}

	return &Manager{
		store:          store,
		roomTTL:        options.RoomTTL,
		emptyRoomGrace: options.EmptyRoomGrace,
		revocationTTL:  options.RevocationTTL,
		maxPendingICE:  options.MaxPendingICE,
		publisher:      options.Publisher,
		logger:         options.Logger,
		metrics:        options.Metrics,
		now:            options.Now,
	}
}

func (m *Manager) storeTTL(room *Room) time.Duration {
	ttl := room.ExpiresAt.Sub(m.now()) + time.Minute
	if ttl < time.Minute {
		ttl = time.Minute
	}

	return ttl
}

func (m *Manager) saveRoom(ctx context.Context, room *Room) error {
	if err := m.store.SaveRoom(ctx, room, m.storeTTL(room)); err != nil {
		return err
	}
	ids, err := m.store.ListRoomIDs(ctx)
	if err == nil && m.metrics != nil {
		m.metrics.RoomsActive.Store(int64(len(ids)))
	}

	return nil
}

// Join authorizes and records a participant entering a token-authorized room.
func (m *Manager) Join(ctx context.Context, request JoinRequest) (*JoinResult, error) {
	if request.Role != RoleCandidate && request.Role != RoleRecruiter {
		return nil, ErrInvalidRole
	}

	revoked, err := m.store.IsInterviewRevoked(ctx, request.InterviewID)
	if err != nil {
		return nil, err
	}
	if revoked {
		return nil, ErrInterviewRevoked
	}

	now := m.now()
	room, err := m.store.GetRoom(ctx, request.RoomID)
	if err != nil && !errors.Is(err, ErrRoomNotFound) {
		return nil, err
	}

	created := false
	if errors.Is(err, ErrRoomNotFound) {
		room = &Room{
			ID:           request.RoomID,
			InterviewID:  request.InterviewID,
			CreatedAt:    now,
			ExpiresAt:    now.Add(m.roomTTL),
			Participants: make(map[Role]*Participant),
			PendingICE:   make(map[Role][]QueuedICE),
		}
		created = true
	} else {
		if room.InterviewID != request.InterviewID {
			return nil, ErrForbidden
		}
		if room.Closed {
			return nil, ErrRoomClosed
		}
		if !now.Before(room.ExpiresAt) {
			_ = m.store.DeleteRoom(ctx, room.ID)

			return nil, ErrRoomExpired
		}
	}

	if room.Participants == nil {
		room.Participants = make(map[Role]*Participant)
	}
	if room.PendingICE == nil {
		room.PendingICE = make(map[Role][]QueuedICE)
	}

	existing := room.Participants[request.Role]
	if existing != nil && existing.UserID != request.UserID {
		return nil, ErrForbidden
	}
	if existing == nil && len(room.Participants) >= MaxParticipants {
		return nil, ErrRoomFull
	}

	replacedConnectionID := ""
	reconnected := existing != nil
	if existing != nil && existing.ConnectionID != "" && existing.ConnectionID != request.ConnectionID {
		replacedConnectionID = existing.ConnectionID
	}

	participant := &Participant{
		UserID:          request.UserID,
		Name:            request.Name,
		Role:            request.Role,
		ConnectionID:    request.ConnectionID,
		Connected:       true,
		ConnectionState: "connected",
		JoinedAt:        now,
		LastSeenAt:      now,
	}
	if existing != nil {
		participant.JoinedAt = existing.JoinedAt
		participant.ConnectionState = existing.ConnectionState
		participant.ICEConnectionState = existing.ICEConnectionState
	}
	room.Participants[request.Role] = participant
	room.EmptySince = nil

	startedNow := false
	if !room.Started {
		room.Started = true
		room.StartedAt = &now
		startedNow = true
	}

	if err := m.saveRoom(ctx, room); err != nil {
		return nil, err
	}
	if created && m.metrics != nil {
		m.metrics.RoomsCreated.Add(1)
	}

	ref := &events.ParticipantRef{UserID: participant.UserID, Role: string(participant.Role), Name: participant.Name}
	if startedNow {
		m.publisher.Publish(events.Event{
			EventID:     newEventID(),
			Type:        events.InterviewStarted,
			OccurredAt:  now.UTC(),
			InterviewID: room.InterviewID,
			RoomID:      room.ID,
			Participant: ref,
		})
	}
	m.publisher.Publish(events.Event{
		EventID:     newEventID(),
		Type:        events.ParticipantJoined,
		OccurredAt:  now.UTC(),
		InterviewID: room.InterviewID,
		RoomID:      room.ID,
		Participant: ref,
		Data:        map[string]any{"reconnected": reconnected},
	})

	return &JoinResult{
		Room:                 room.Clone(),
		Participant:          participantCopy(participant),
		ReplacedConnectionID: replacedConnectionID,
		InterviewStarted:     startedNow,
		Reconnected:          reconnected,
	}, nil
}

// Leave marks a connected participant as disconnected and updates presence.
func (m *Manager) Leave(ctx context.Context, roomID string, role Role, connectionID, reason string) (*Participant, bool, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return nil, false, err
	}
	participant := room.Participants[role]
	if participant == nil || participant.ConnectionID != connectionID {
		return nil, false, ErrConnectionMismatch
	}

	now := m.now()
	participant.Connected = false
	participant.ConnectionID = ""
	participant.ConnectionState = "disconnected"
	participant.LastSeenAt = now
	if room.ConnectedCount() == 0 && room.EmptySince == nil {
		room.EmptySince = &now
	}
	if err := m.saveRoom(ctx, room); err != nil {
		return nil, false, err
	}

	copied := participantCopy(participant)
	m.publisher.Publish(events.Event{
		EventID:     newEventID(),
		Type:        events.ParticipantLeft,
		OccurredAt:  now.UTC(),
		InterviewID: room.InterviewID,
		RoomID:      room.ID,
		Participant: &events.ParticipantRef{UserID: copied.UserID, Role: string(copied.Role), Name: copied.Name},
		Data:        map[string]any{"reason": reason},
	})

	return copied, true, nil
}

// UpdateConnectionState updates RTCPeerConnection and ICE connection states for a participant.
func (m *Manager) UpdateConnectionState(ctx context.Context, roomID string, role Role, connectionID, pcState, iceState string) (*Participant, *Room, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return nil, nil, err
	}
	participant := room.Participants[role]
	if participant == nil || participant.ConnectionID != connectionID {
		return nil, nil, ErrConnectionMismatch
	}
	if pcState != "" {
		participant.ConnectionState = pcState
	}
	if iceState != "" {
		participant.ICEConnectionState = iceState
	}
	participant.LastSeenAt = m.now()
	if err := m.saveRoom(ctx, room); err != nil {
		return nil, nil, err
	}

	return participantCopy(participant), room.Clone(), nil
}

// PublishConnectionFailed notifies Laravel about a failed WebRTC connection.
func (m *Manager) PublishConnectionFailed(room *Room, participant *Participant, reason string) {
	if room == nil || participant == nil {
		return
	}
	m.publisher.Publish(events.Event{
		EventID:     newEventID(),
		Type:        events.ConnectionFailed,
		OccurredAt:  m.now().UTC(),
		InterviewID: room.InterviewID,
		RoomID:      room.ID,
		Participant: &events.ParticipantRef{UserID: participant.UserID, Role: string(participant.Role), Name: participant.Name},
		Data:        map[string]any{"reason": reason},
	})
}

// GetRoom returns a copy of the room.
func (m *Manager) GetRoom(ctx context.Context, roomID string) (*Room, error) {
	return m.store.GetRoom(ctx, roomID)
}

// IsConnected reports whether a role currently has a connected participant.
func (m *Manager) IsConnected(ctx context.Context, roomID string, role Role) (bool, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return false, err
	}

	return room.HasConnectedRole(role), nil
}

// QueueICE stores an ICE candidate for a recipient who has not joined yet.
func (m *Manager) QueueICE(ctx context.Context, roomID string, fromRole Role, toRole Role, payload json.RawMessage) error {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return err
	}
	if room.PendingICE == nil {
		room.PendingICE = make(map[Role][]QueuedICE)
	}
	queue := append(room.PendingICE[toRole], QueuedICE{
		From:     fromRole,
		Payload:  append(json.RawMessage(nil), payload...),
		QueuedAt: m.now(),
	})
	if len(queue) > m.maxPendingICE {
		queue = queue[len(queue)-m.maxPendingICE:]
	}
	room.PendingICE[toRole] = queue

	return m.saveRoom(ctx, room)
}

// DrainQueuedICE removes and returns queued ICE candidates for a role.
func (m *Manager) DrainQueuedICE(ctx context.Context, roomID string, role Role) ([]QueuedICE, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return nil, err
	}
	queued := room.PendingICE[role]
	if len(queued) == 0 {
		return nil, nil
	}
	delete(room.PendingICE, role)
	if err := m.saveRoom(ctx, room); err != nil {
		return nil, err
	}

	return queued, nil
}

// NextChatSequence atomically increments the room chat sequence number.
func (m *Manager) NextChatSequence(ctx context.Context, roomID string) (uint64, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return 0, err
	}
	room.ChatSequence++
	if err := m.saveRoom(ctx, room); err != nil {
		return 0, err
	}

	return room.ChatSequence, nil
}

// CloseRoom closes a room, removes it, revokes its interview tokens and optionally emits interview.ended.
func (m *Manager) CloseRoom(ctx context.Context, roomID, reason string, notifyWorkflow bool) (*Room, error) {
	room, err := m.store.GetRoom(ctx, roomID)
	if err != nil {
		return nil, err
	}
	if err := m.closeRoomLoaded(ctx, room, reason, notifyWorkflow); err != nil {
		return nil, err
	}

	return room.Clone(), nil
}

func (m *Manager) closeRoomLoaded(ctx context.Context, room *Room, reason string, notifyWorkflow bool) error {
	now := m.now()
	room.Closed = true
	room.ClosedAt = &now
	for _, participant := range room.Participants {
		if participant != nil {
			participant.Connected = false
			participant.ConnectionID = ""
			participant.ConnectionState = "closed"
			participant.LastSeenAt = now
		}
	}
	if err := m.store.DeleteRoom(ctx, room.ID); err != nil {
		return err
	}
	if err := m.store.RevokeInterview(ctx, room.InterviewID, m.revocationTTL); err != nil {
		return err
	}
	if ids, err := m.store.ListRoomIDs(ctx); err == nil && m.metrics != nil {
		m.metrics.RoomsActive.Store(int64(len(ids)))
	}
	if notifyWorkflow && room.Started {
		m.publisher.Publish(events.Event{
			EventID:     newEventID(),
			Type:        events.InterviewEnded,
			OccurredAt:  now.UTC(),
			InterviewID: room.InterviewID,
			RoomID:      room.ID,
			Data:        map[string]any{"reason": reason},
		})
	}

	return nil
}

// CloseInterview closes all active rooms for an interview and revokes access tokens for it.
func (m *Manager) CloseInterview(ctx context.Context, interviewID int64, reason string) ([]*Room, error) {
	ids, err := m.store.ListRoomIDs(ctx)
	if err != nil {
		return nil, err
	}
	closed := make([]*Room, 0, 1)
	for _, roomID := range ids {
		room, err := m.store.GetRoom(ctx, roomID)
		if err != nil {
			if errors.Is(err, ErrRoomNotFound) {
				continue
			}

			return closed, err
		}
		if room.InterviewID != interviewID {
			continue
		}
		if err := m.closeRoomLoaded(ctx, room, reason, false); err != nil {
			return closed, err
		}
		closed = append(closed, room.Clone())
	}
	if err := m.store.RevokeInterview(ctx, interviewID, m.revocationTTL); err != nil {
		return closed, err
	}

	return closed, nil
}

// CleanupExpired closes expired or empty rooms whose grace period has elapsed.
func (m *Manager) CleanupExpired(ctx context.Context) []*Room {
	ids, err := m.store.ListRoomIDs(ctx)
	if err != nil {
		m.logger.Warn("list rooms for cleanup failed", "error", err)

		return nil
	}
	now := m.now()
	var closed []*Room
	for _, roomID := range ids {
		room, err := m.store.GetRoom(ctx, roomID)
		if err != nil {
			continue
		}
		reason := ""
		switch {
		case room.Closed:
			reason = "closed"
		case !now.Before(room.ExpiresAt):
			reason = "expired"
		case room.ConnectedCount() == 0 && room.EmptySince != nil && now.Sub(*room.EmptySince) >= m.emptyRoomGrace:
			reason = "inactivity"
		}
		if reason == "" {
			continue
		}
		if err := m.closeRoomLoaded(ctx, room, reason, true); err != nil {
			m.logger.Warn("cleanup room failed", "room_id", room.ID, "error", err)
			continue
		}
		closed = append(closed, room.Clone())
	}

	return closed
}

// RevokeToken adds a JWT ID to the revocation list.
func (m *Manager) RevokeToken(ctx context.Context, jti string, ttl time.Duration) error {
	if ttl <= 0 {
		ttl = m.revocationTTL
	}

	return m.store.RevokeToken(ctx, jti, ttl)
}

// IsTokenRevoked reports whether a JWT ID has been revoked.
func (m *Manager) IsTokenRevoked(ctx context.Context, jti string) (bool, error) {
	return m.store.IsTokenRevoked(ctx, jti)
}

// IsInterviewRevoked reports whether interview access has been revoked.
func (m *Manager) IsInterviewRevoked(ctx context.Context, interviewID int64) (bool, error) {
	return m.store.IsInterviewRevoked(ctx, interviewID)
}

// Ping checks store readiness.
func (m *Manager) Ping(ctx context.Context) error {
	return m.store.Ping(ctx)
}

// Store returns the underlying store (used by readiness checks and tests).
func (m *Manager) Store() Store {
	return m.store
}

func participantCopy(participant *Participant) *Participant {
	if participant == nil {
		return nil
	}
	copied := *participant

	return &copied
}

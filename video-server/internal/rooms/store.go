package rooms

import (
	"context"
	"sync"
	"time"
)

// Store abstracts room state, presence and revocation storage.
type Store interface {
	Ping(ctx context.Context) error
	GetRoom(ctx context.Context, roomID string) (*Room, error)
	SaveRoom(ctx context.Context, room *Room, ttl time.Duration) error
	DeleteRoom(ctx context.Context, roomID string) error
	ListRoomIDs(ctx context.Context) ([]string, error)
	RevokeInterview(ctx context.Context, interviewID int64, ttl time.Duration) error
	IsInterviewRevoked(ctx context.Context, interviewID int64) (bool, error)
	RevokeToken(ctx context.Context, jti string, ttl time.Duration) error
	IsTokenRevoked(ctx context.Context, jti string) (bool, error)
	Close() error
}

// MemoryStore is a concurrency-safe in-process store for single-instance deployments and tests.
type MemoryStore struct {
	mu           sync.RWMutex
	rooms        map[string]*Room
	roomExpiry   map[string]time.Time
	revokedRooms map[int64]time.Time
	revokedJTIs  map[string]time.Time
	now          func() time.Time
}

// NewMemoryStore creates an empty in-memory store.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		rooms:        make(map[string]*Room),
		roomExpiry:   make(map[string]time.Time),
		revokedRooms: make(map[int64]time.Time),
		revokedJTIs:  make(map[string]time.Time),
		now:          time.Now,
	}
}

// Ping implements Store.
func (s *MemoryStore) Ping(context.Context) error {
	return nil
}

// GetRoom implements Store.
func (s *MemoryStore) GetRoom(_ context.Context, roomID string) (*Room, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	room, ok := s.rooms[roomID]
	if !ok {
		return nil, ErrRoomNotFound
	}
	if expiry, ok := s.roomExpiry[roomID]; ok && !s.now().Before(expiry) {
		delete(s.rooms, roomID)
		delete(s.roomExpiry, roomID)

		return nil, ErrRoomNotFound
	}

	return room.Clone(), nil
}

// SaveRoom implements Store.
func (s *MemoryStore) SaveRoom(_ context.Context, room *Room, ttl time.Duration) error {
	if room == nil {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	s.rooms[room.ID] = room.Clone()
	s.roomExpiry[room.ID] = s.now().Add(ttl)

	return nil
}

// DeleteRoom implements Store.
func (s *MemoryStore) DeleteRoom(_ context.Context, roomID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	delete(s.rooms, roomID)
	delete(s.roomExpiry, roomID)

	return nil
}

// ListRoomIDs implements Store.
func (s *MemoryStore) ListRoomIDs(_ context.Context) ([]string, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	ids := make([]string, 0, len(s.rooms))
	now := s.now()
	for id := range s.rooms {
		if expiry, ok := s.roomExpiry[id]; ok && !now.Before(expiry) {
			continue
		}
		ids = append(ids, id)
	}

	return ids, nil
}

// RevokeInterview implements Store.
func (s *MemoryStore) RevokeInterview(_ context.Context, interviewID int64, ttl time.Duration) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.revokedRooms[interviewID] = s.now().Add(ttl)

	return nil
}

// IsInterviewRevoked implements Store.
func (s *MemoryStore) IsInterviewRevoked(_ context.Context, interviewID int64) (bool, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	expiry, ok := s.revokedRooms[interviewID]
	if !ok {
		return false, nil
	}
	if !s.now().Before(expiry) {
		return false, nil
	}

	return true, nil
}

// RevokeToken implements Store.
func (s *MemoryStore) RevokeToken(_ context.Context, jti string, ttl time.Duration) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.revokedJTIs[jti] = s.now().Add(ttl)

	return nil
}

// IsTokenRevoked implements Store.
func (s *MemoryStore) IsTokenRevoked(_ context.Context, jti string) (bool, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	expiry, ok := s.revokedJTIs[jti]
	if !ok {
		return false, nil
	}
	if !s.now().Before(expiry) {
		return false, nil
	}

	return true, nil
}

// Close implements Store.
func (s *MemoryStore) Close() error {
	return nil
}

package rooms

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

const redisPrefix = "jobbridge:video:"

// RedisStore persists rooms, presence and revocations for multi-instance deployments.
type RedisStore struct {
	client *redis.Client
}

// NewRedisStore connects to Redis using REDIS_URL.
func NewRedisStore(ctx context.Context, rawURL string) (*RedisStore, error) {
	options, err := redis.ParseURL(rawURL)
	if err != nil {
		return nil, fmt.Errorf("parse REDIS_URL: %w", err)
	}
	client := redis.NewClient(options)
	if err := client.Ping(ctx).Err(); err != nil {
		_ = client.Close()

		return nil, fmt.Errorf("connect redis: %w", err)
	}

	return &RedisStore{client: client}, nil
}

func roomKey(roomID string) string {
	return redisPrefix + "room:" + roomID
}

func revokedInterviewKey(interviewID int64) string {
	return redisPrefix + "revoked:interview:" + strconv.FormatInt(interviewID, 10)
}

func revokedTokenKey(jti string) string {
	return redisPrefix + "revoked:token:" + jti
}

// Ping implements Store.
func (s *RedisStore) Ping(ctx context.Context) error {
	return s.client.Ping(ctx).Err()
}

// GetRoom implements Store.
func (s *RedisStore) GetRoom(ctx context.Context, roomID string) (*Room, error) {
	raw, err := s.client.Get(ctx, roomKey(roomID)).Bytes()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return nil, ErrRoomNotFound
		}

		return nil, fmt.Errorf("get room: %w", err)
	}
	var room Room
	if err := json.Unmarshal(raw, &room); err != nil {
		return nil, fmt.Errorf("decode room: %w", err)
	}

	return &room, nil
}

// SaveRoom implements Store.
func (s *RedisStore) SaveRoom(ctx context.Context, room *Room, ttl time.Duration) error {
	if room == nil {
		return nil
	}
	raw, err := json.Marshal(room)
	if err != nil {
		return fmt.Errorf("encode room: %w", err)
	}
	if ttl <= 0 {
		ttl = time.Minute
	}

	return s.client.Set(ctx, roomKey(room.ID), raw, ttl).Err()
}

// DeleteRoom implements Store.
func (s *RedisStore) DeleteRoom(ctx context.Context, roomID string) error {
	return s.client.Del(ctx, roomKey(roomID)).Err()
}

// ListRoomIDs implements Store.
func (s *RedisStore) ListRoomIDs(ctx context.Context) ([]string, error) {
	var cursor uint64
	var ids []string
	for {
		keys, next, err := s.client.Scan(ctx, cursor, redisPrefix+"room:*", 100).Result()
		if err != nil {
			return nil, fmt.Errorf("scan rooms: %w", err)
		}
		for _, key := range keys {
			ids = append(ids, strings.TrimPrefix(key, redisPrefix+"room:"))
		}
		cursor = next
		if cursor == 0 {
			break
		}
	}

	return ids, nil
}

// RevokeInterview implements Store.
func (s *RedisStore) RevokeInterview(ctx context.Context, interviewID int64, ttl time.Duration) error {
	if ttl <= 0 {
		ttl = time.Hour
	}

	return s.client.Set(ctx, revokedInterviewKey(interviewID), "1", ttl).Err()
}

// IsInterviewRevoked implements Store.
func (s *RedisStore) IsInterviewRevoked(ctx context.Context, interviewID int64) (bool, error) {
	count, err := s.client.Exists(ctx, revokedInterviewKey(interviewID)).Result()
	if err != nil {
		return false, fmt.Errorf("check interview revocation: %w", err)
	}

	return count > 0, nil
}

// RevokeToken implements Store.
func (s *RedisStore) RevokeToken(ctx context.Context, jti string, ttl time.Duration) error {
	if ttl <= 0 {
		ttl = time.Hour
	}

	return s.client.Set(ctx, revokedTokenKey(jti), "1", ttl).Err()
}

// IsTokenRevoked implements Store.
func (s *RedisStore) IsTokenRevoked(ctx context.Context, jti string) (bool, error) {
	count, err := s.client.Exists(ctx, revokedTokenKey(jti)).Result()
	if err != nil {
		return false, fmt.Errorf("check token revocation: %w", err)
	}

	return count > 0, nil
}

// Close implements Store.
func (s *RedisStore) Close() error {
	return s.client.Close()
}

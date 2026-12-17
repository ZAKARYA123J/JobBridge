package rooms

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"

	"github.com/redis/go-redis/v9"
)

// RoomEvent is a signaling message published across instances for a room.
type RoomEvent struct {
	OriginInstance      string          `json:"origin_instance"`
	RoomID              string          `json:"room_id"`
	TargetRole          string          `json:"target_role,omitempty"`
	ExcludeConnectionID string          `json:"exclude_connection_id,omitempty"`
	Message             json.RawMessage `json:"message"`
}

// Broker distributes signaling events across multiple server instances.
type Broker interface {
	Publish(ctx context.Context, event RoomEvent) error
	Close() error
}

// RedisBroker implements Broker using Redis pub/sub.
type RedisBroker struct {
	client  *redis.Client
	channel string
	pubsub  *redis.PubSub
	logger  *slog.Logger
}

// NewRedisBroker creates a Redis pub/sub broker.
func NewRedisBroker(ctx context.Context, rawURL string, logger *slog.Logger) (*RedisBroker, error) {
	options, err := redis.ParseURL(rawURL)
	if err != nil {
		return nil, fmt.Errorf("parse REDIS_URL: %w", err)
	}
	client := redis.NewClient(options)
	if err := client.Ping(ctx).Err(); err != nil {
		_ = client.Close()

		return nil, fmt.Errorf("connect redis broker: %w", err)
	}
	if logger == nil {
		logger = slog.Default()
	}

	return &RedisBroker{
		client:  client,
		channel: redisPrefix + "events",
		logger:  logger,
	}, nil
}

// Publish implements Broker.
func (b *RedisBroker) Publish(ctx context.Context, event RoomEvent) error {
	raw, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("marshal room event: %w", err)
	}

	return b.client.Publish(ctx, b.channel, raw).Err()
}

// Listen subscribes to the Redis channel until ctx is cancelled.
func (b *RedisBroker) Listen(ctx context.Context, handler func(RoomEvent)) {
	pubsub := b.client.Subscribe(ctx, b.channel)
	b.pubsub = pubsub
	defer func() {
		_ = pubsub.Close()
	}()

	channel := pubsub.Channel()
	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-channel:
			if !ok {
				return
			}
			var event RoomEvent
			if err := json.Unmarshal([]byte(msg.Payload), &event); err != nil {
				b.logger.Warn("invalid redis room event", "error", err)
				continue
			}
			handler(event)
		}
	}
}

// Close implements Broker.
func (b *RedisBroker) Close() error {
	if b.pubsub != nil {
		_ = b.pubsub.Close()
	}

	return b.client.Close()
}

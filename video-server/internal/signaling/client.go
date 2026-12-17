package signaling

import (
	"encoding/json"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"golang.org/x/time/rate"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/protocol"
	"github.com/jobbridge/video-server/internal/rooms"
)

type outbound struct {
	data   []byte
	close  bool
	code   int
	reason string
}

// Client is one authenticated or pending WebSocket connection.
type Client struct {
	id     string
	hub    *Hub
	conn   *websocket.Conn
	send   chan outbound
	ip     string
	logger *slog.Logger

	limiter     *rate.Limiter
	chatLimiter *rate.Limiter

	authenticated atomic.Bool
	joined        atomic.Bool
	claims        atomic.Pointer[auth.Claims]

	roomID string
	role   rooms.Role

	authMu    sync.Mutex
	authTimer *time.Timer
}

func newClient(hub *Hub, conn *websocket.Conn, ip string) *Client {
	client := &Client{
		id:          uuid.NewString(),
		hub:         hub,
		conn:        conn,
		send:        make(chan outbound, 128),
		ip:          ip,
		logger:      hub.logger.With("connection_id", ""),
		limiter:     rate.NewLimiter(rate.Limit(hub.cfg.MessageRatePerSecond), hub.cfg.MessageRateBurst),
		chatLimiter: rate.NewLimiter(rate.Limit(hub.cfg.ChatRatePerSecond), hub.cfg.ChatRateBurst),
	}
	client.logger = hub.logger.With("connection_id", client.id)

	return client
}

func (c *Client) summary() protocol.ParticipantSummary {
	claims := c.claims.Load()
	if claims == nil {
		return protocol.ParticipantSummary{}
	}

	return protocol.ParticipantSummary{
		UserID:    claims.UserID,
		Name:      claims.Name,
		Role:      claims.Role,
		Connected: c.joined.Load(),
	}
}

func (c *Client) enqueueMessage(msg protocol.Message) bool {
	raw, err := json.Marshal(msg)
	if err != nil {
		c.logger.Error("marshal outbound message failed", "type", msg.Type, "error", err)
		return false
	}
	if !c.enqueueRaw(raw) {
		return false
	}
	if c.hub.metrics != nil {
		c.hub.metrics.MessagesOut.Add(1)
	}

	return true
}

func (c *Client) sendError(code, message string) {
	msg, err := protocol.New(protocol.EventError, protocol.ErrorPayload{Code: code, Message: message})
	if err != nil {
		return
	}
	c.enqueueMessage(msg)
}

func (c *Client) enqueueRaw(raw []byte) bool {
	select {
	case c.send <- outbound{data: raw}:
		return true
	default:
		c.logger.Warn("outbound queue full; closing slow connection")
		c.hub.forceClose(c)

		return false
	}
}

// sendThenClose queues a final message, then a WebSocket close frame.
func (c *Client) sendThenClose(msg protocol.Message, code int, reason string) {
	raw, err := json.Marshal(msg)
	if err != nil {
		c.hub.forceClose(c)
		return
	}
	if len(reason) > 120 {
		reason = reason[:120]
	}
	select {
	case c.send <- outbound{data: raw, close: true, code: code, reason: reason}:
		if c.hub.metrics != nil {
			c.hub.metrics.MessagesOut.Add(1)
		}
	default:
		c.hub.forceClose(c)
	}
}

func (c *Client) startAuthTimer() {
	duration := c.hub.cfg.AuthTimeout
	c.authMu.Lock()
	c.authTimer = time.AfterFunc(duration, func() {
		if c.authenticated.Load() {
			return
		}
		msg, _ := protocol.New(protocol.EventAuthenticationFailed, protocol.ErrorPayload{
			Code:    "authentication_timeout",
			Message: "Authentication timed out.",
		})
		c.sendThenClose(msg, 4001, "authentication timeout")
	})
	c.authMu.Unlock()
}

func (c *Client) stopAuthTimer() {
	c.authMu.Lock()
	if c.authTimer != nil {
		c.authTimer.Stop()
		c.authTimer = nil
	}
	c.authMu.Unlock()
}

func (c *Client) writePump() {
	ticker := time.NewTicker(c.hub.cfg.HeartbeatInterval)
	defer func() {
		ticker.Stop()
		_ = c.conn.Close()
	}()

	for {
		select {
		case out := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(c.hub.cfg.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.TextMessage, out.data); err != nil {
				return
			}
			if out.close {
				_ = c.conn.WriteControl(
					websocket.CloseMessage,
					websocket.FormatCloseMessage(out.code, out.reason),
					time.Now().Add(c.hub.cfg.WriteTimeout),
				)

				return
			}
		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(c.hub.cfg.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (c *Client) readPump() {
	c.conn.SetReadLimit(c.hub.cfg.MaxMessageBytes)
	_ = c.conn.SetReadDeadline(time.Now().Add(c.hub.cfg.ReadTimeout))
	c.conn.SetPongHandler(func(string) error {
		_ = c.conn.SetReadDeadline(time.Now().Add(c.hub.cfg.ReadTimeout))

		return nil
	})

	for {
		messageType, data, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		_ = c.conn.SetReadDeadline(time.Now().Add(c.hub.cfg.ReadTimeout))
		if messageType != websocket.TextMessage {
			c.sendError("invalid_message", "Only text JSON messages are supported.")

			continue
		}
		c.hub.handleMessage(c, data)
	}
}

func (c *Client) closeWithReason(reason string, code int) {
	msg, _ := protocol.New(protocol.EventDisconnect, map[string]string{"reason": reason})
	c.sendThenClose(msg, code, reason)
}

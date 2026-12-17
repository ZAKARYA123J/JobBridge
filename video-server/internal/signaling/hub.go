package signaling

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"github.com/jobbridge/video-server/internal/auth"
	"github.com/jobbridge/video-server/internal/config"
	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/protocol"
	"github.com/jobbridge/video-server/internal/rooms"
	"github.com/jobbridge/video-server/internal/webrtc"
)

// Hub manages WebSocket clients, authentication, signaling and room membership.
type Hub struct {
	cfg      config.Config
	rooms    *rooms.Manager
	verifier *auth.Verifier
	ice      webrtc.ICEConfig
	broker   rooms.Broker
	logger   *slog.Logger
	metrics  *metrics.Metrics
	upgrader websocket.Upgrader

	mu               sync.RWMutex
	clients          map[string]*Client
	byRoom           map[string]map[rooms.Role]*Client
	ipCounts         map[string]int
	totalConnections int
	shuttingDown     atomic.Bool
}

// NewHub creates a signaling hub.
func NewHub(
	cfg config.Config,
	manager *rooms.Manager,
	verifier *auth.Verifier,
	ice webrtc.ICEConfig,
	broker rooms.Broker,
	logger *slog.Logger,
	appMetrics *metrics.Metrics,
) *Hub {
	if logger == nil {
		logger = slog.Default()
	}
	if appMetrics == nil {
		appMetrics = &metrics.Metrics{}
	}
	hub := &Hub{
		cfg:      cfg,
		rooms:    manager,
		verifier: verifier,
		ice:      ice,
		broker:   broker,
		logger:   logger,
		metrics:  appMetrics,
		clients:  make(map[string]*Client),
		byRoom:   make(map[string]map[rooms.Role]*Client),
		ipCounts: make(map[string]int),
	}
	hub.upgrader = websocket.Upgrader{
		ReadBufferSize:  4096,
		WriteBufferSize: 4096,
		CheckOrigin:     hub.checkOrigin,
	}

	return hub
}

// Handler returns the HTTP WebSocket upgrade handler.
func (h *Hub) Handler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if h.shuttingDown.Load() {
			http.Error(w, "service is shutting down", http.StatusServiceUnavailable)

			return
		}
		if !h.checkOrigin(r) {
			http.Error(w, "origin not allowed", http.StatusForbidden)

			return
		}
		if !isWebSocketUpgrade(r) {
			http.Error(w, "websocket upgrade required", http.StatusUpgradeRequired)

			return
		}
		ip := clientIP(r)
		if !h.reserveConnection(ip) {
			http.Error(w, "connection limit exceeded", http.StatusTooManyRequests)

			return
		}

		conn, err := h.upgrader.Upgrade(w, r, nil)
		if err != nil {
			h.releaseReservation(ip)

			return
		}

		client := newClient(h, conn, ip)
		h.mu.Lock()
		if h.shuttingDown.Load() {
			h.mu.Unlock()
			h.releaseReservation(ip)
			_ = conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseGoingAway, "shutdown"), time.Now().Add(time.Second))
			_ = conn.Close()

			return
		}
		h.clients[client.id] = client
		h.totalConnections++
		h.ipCounts[ip]++
		h.mu.Unlock()
		h.metrics.ActiveConnections.Add(1)
		h.metrics.ConnectionsTotal.Add(1)
		client.logger.Info("websocket connected", "remote_ip", ip)

		go client.writePump()
		client.startAuthTimer()
		connectPayload := map[string]any{
			"connection_id":         client.id,
			"heartbeat_interval_ms": h.cfg.HeartbeatInterval.Milliseconds(),
			"auth_timeout_ms":       h.cfg.AuthTimeout.Milliseconds(),
			"protocol_version":      1,
		}
		if msg, err := protocol.New(protocol.EventConnect, connectPayload); err == nil {
			client.enqueueMessage(msg)
		}
		client.readPump()
		h.unregister(client)
	}
}

// DeliverBrokerEvent delivers a cross-instance signaling event to local clients.
func (h *Hub) DeliverBrokerEvent(event rooms.RoomEvent) {
	h.deliverLocal(event)
}

func (h *Hub) checkOrigin(r *http.Request) bool {
	origin := strings.TrimSpace(r.Header.Get("Origin"))
	if origin == "" {
		return true
	}
	for _, allowed := range h.cfg.AllowedOrigins {
		if allowed == "*" {
			return true
		}
		if strings.EqualFold(strings.TrimRight(allowed, "/"), strings.TrimRight(origin, "/")) {
			return true
		}
	}
	parsed, err := url.Parse(origin)
	if err == nil && strings.EqualFold(parsed.Host, r.Host) {
		return true
	}

	return false
}

func isWebSocketUpgrade(r *http.Request) bool {
	return strings.Contains(strings.ToLower(r.Header.Get("Connection")), "upgrade") &&
		strings.EqualFold(r.Header.Get("Upgrade"), "websocket")
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}

	return host
}

func (h *Hub) reserveConnection(ip string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.totalConnections >= h.cfg.MaxConnections {
		return false
	}
	if h.ipCounts[ip] >= h.cfg.MaxConnectionsPerIP {
		return false
	}

	return true
}

func (h *Hub) releaseReservation(string) {}

func (h *Hub) unregister(client *Client) {
	client.stopAuthTimer()
	if client.joined.Swap(false) {
		h.leaveRoom(client, "disconnected")
	}
	h.mu.Lock()
	if _, ok := h.clients[client.id]; ok {
		delete(h.clients, client.id)
		if h.ipCounts[client.ip] > 0 {
			h.ipCounts[client.ip]--
		}
		if h.ipCounts[client.ip] == 0 {
			delete(h.ipCounts, client.ip)
		}
		if h.totalConnections > 0 {
			h.totalConnections--
		}
		h.metrics.ActiveConnections.Add(-1)
	}
	h.mu.Unlock()
}

func (h *Hub) forceClose(client *Client) {
	_ = client.conn.Close()
}

func (h *Hub) handleMessage(client *Client, data []byte) {
	msg, err := protocol.DecodeMessage(data)
	if err != nil {
		client.sendError("invalid_message", "Malformed signaling message.")
		return
	}
	if !protocol.IsKnownEvent(msg.Type) {
		client.sendError("unknown_event", "Unsupported event type.")

		return
	}
	if !client.limiter.Allow() {
		h.metrics.RateLimited.Add(1)
		client.sendError("rate_limited", "Too many messages. Slow down.")

		return
	}
	h.metrics.MessagesIn.Add(1)

	switch msg.Type {
	case protocol.EventConnect:
		payload := map[string]any{
			"connection_id":         client.id,
			"heartbeat_interval_ms": h.cfg.HeartbeatInterval.Milliseconds(),
			"auth_timeout_ms":       h.cfg.AuthTimeout.Milliseconds(),
			"protocol_version":      1,
		}
		if response, err := protocol.New(protocol.EventConnect, payload); err == nil {
			client.enqueueMessage(response)
		}
	case protocol.EventAuthenticate:
		h.handleAuthenticate(client, msg.Payload)
	case protocol.EventHeartbeat:
		response, err := protocol.New(protocol.EventHeartbeatAck, protocol.HeartbeatAckPayload{
			ServerTime: time.Now().UTC().Format(time.RFC3339Nano),
		})
		if err == nil {
			client.enqueueMessage(response)
		}
	case protocol.EventJoinRoom:
		h.handleJoinRoom(client, msg.Payload)
	case protocol.EventLeaveRoom:
		h.handleLeaveRoom(client)
	case protocol.EventOffer:
		h.handleSDPRelay(client, protocol.EventOffer, msg.Payload)
	case protocol.EventAnswer:
		h.handleSDPRelay(client, protocol.EventAnswer, msg.Payload)
	case protocol.EventICECandidate:
		h.handleICERelay(client, msg.Payload)
	case protocol.EventRenegotiation:
		h.handleRenegotiation(client, msg.Payload)
	case protocol.EventConnectionStateChanged:
		h.handleConnectionState(client, msg.Payload, false)
	case protocol.EventICEConnectionStateChanged:
		h.handleConnectionState(client, msg.Payload, true)
	case protocol.EventChatMessage:
		h.handleChat(client, msg.Payload)
	case protocol.EventEndInterview:
		h.handleEndInterview(client, msg.Payload)
	}
}

func (h *Hub) handleAuthenticate(client *Client, raw json.RawMessage) {
	if client.authenticated.Load() {
		client.sendError("already_authenticated", "This connection is already authenticated.")

		return
	}
	payload, err := protocol.DecodePayload[protocol.AuthenticatePayload](raw)
	if err != nil || strings.TrimSpace(payload.Token) == "" || len(payload.Token) > 4096 {
		h.rejectAuth(client, "invalid_token", "Invalid or expired access token.")

		return
	}
	claims, err := h.verifier.Verify(payload.Token)
	if err != nil {
		h.rejectAuth(client, "invalid_token", "Invalid or expired access token.")

		return
	}

	ctx, cancel := requestContext()
	defer cancel()
	revokedToken, err := h.rooms.IsTokenRevoked(ctx, claims.ID)
	if err != nil {
		h.logger.Error("token revocation check failed", "error", err)
		h.rejectAuth(client, "auth_unavailable", "Authentication is temporarily unavailable.")

		return
	}
	revokedInterview, err := h.rooms.IsInterviewRevoked(ctx, claims.InterviewID)
	if err != nil {
		h.logger.Error("interview revocation check failed", "error", err)
		h.rejectAuth(client, "auth_unavailable", "Authentication is temporarily unavailable.")

		return
	}
	if revokedToken || revokedInterview {
		h.rejectAuth(client, "token_revoked", "This interview access has been revoked.")

		return
	}
	role, ok := rooms.NormalizeRole(claims.Role)
	if !ok {
		h.rejectAuth(client, "invalid_token", "Invalid participant role.")

		return
	}
	claims.Role = string(role)
	client.claims.Store(claims)
	client.authenticated.Store(true)
	client.stopAuthTimer()

	expiresAt := ""
	if claims.ExpiresAt != nil {
		expiresAt = claims.ExpiresAt.Time.UTC().Format(time.RFC3339)
	}
	response, err := protocol.New(protocol.EventAuthenticated, protocol.AuthenticatedPayload{
		User: protocol.ParticipantSummary{
			UserID:    claims.UserID,
			Name:      claims.Name,
			Role:      claims.Role,
			Connected: false,
		},
		InterviewID:  claims.InterviewID,
		RoomID:       claims.RoomID,
		ExpiresAt:    expiresAt,
		ICEServers:   h.ice.ServersFor(claims.UserID),
		ConnectionID: client.id,
		HeartbeatMS:  h.cfg.HeartbeatInterval.Milliseconds(),
	})
	if err != nil {
		client.sendError("internal_error", "Could not complete authentication.")

		return
	}
	client.enqueueMessage(response)
	h.logger.Info("websocket authenticated", "user_id", claims.UserID, "role", claims.Role, "interview_id", claims.InterviewID, "room_id", claims.RoomID)
}

func (h *Hub) rejectAuth(client *Client, code, message string) {
	h.metrics.AuthFailures.Add(1)
	h.logger.Warn("websocket authentication failed", "code", code, "remote_ip", client.ip)
	msg, _ := protocol.New(protocol.EventAuthenticationFailed, protocol.ErrorPayload{Code: code, Message: message})
	client.sendThenClose(msg, 4001, code)
}

func (h *Hub) requireAuthenticated(client *Client) bool {
	if !client.authenticated.Load() || client.claims.Load() == nil {
		client.sendError("not_authenticated", "Authenticate before performing this action.")

		return false
	}

	return true
}

func (h *Hub) requireJoined(client *Client) bool {
	if !h.requireAuthenticated(client) {
		return false
	}
	if !client.joined.Load() {
		client.sendError("not_joined", "Join the interview room first.")

		return false
	}

	return true
}

func (h *Hub) handleJoinRoom(client *Client, raw json.RawMessage) {
	if !h.requireAuthenticated(client) {
		return
	}
	if client.joined.Load() {
		client.sendError("already_joined", "This connection has already joined the room.")

		return
	}
	if len(strings.TrimSpace(string(raw))) > 0 && strings.TrimSpace(string(raw)) != "null" {
		if _, err := protocol.DecodePayload[struct{}](raw); err != nil {
			client.sendError("invalid_payload", "join_room does not accept arbitrary fields.")

			return
		}
	}
	claims := client.claims.Load()
	role, ok := rooms.NormalizeRole(claims.Role)
	if !ok {
		client.sendError("invalid_role", "Invalid participant role.")

		return
	}

	ctx, cancel := requestContext()
	defer cancel()
	result, err := h.rooms.Join(ctx, rooms.JoinRequest{
		RoomID:       claims.RoomID,
		InterviewID:  claims.InterviewID,
		UserID:       claims.UserID,
		Name:         claims.Name,
		Role:         role,
		ConnectionID: client.id,
	})
	if err != nil {
		code, message := roomError(err)
		client.logger.Warn("room join rejected", "code", code, "user_id", claims.UserID, "room_id", claims.RoomID)
		client.sendError(code, message)

		return
	}

	if result.ReplacedConnectionID != "" {
		h.closeConnectionByID(result.ReplacedConnectionID, 4002, "superseded", "disconnect", "superseded")
	}

	client.roomID = claims.RoomID
	client.role = role
	client.joined.Store(true)
	h.mu.Lock()
	if h.byRoom[client.roomID] == nil {
		h.byRoom[client.roomID] = make(map[rooms.Role]*Client)
	}
	h.byRoom[client.roomID][client.role] = client
	h.mu.Unlock()

	participants := make([]protocol.ParticipantSummary, 0, len(result.Room.Participants))
	for _, participant := range result.Room.ParticipantsList() {
		participants = append(participants, participantSummary(participant))
	}
	roomInfo := roomInfoFromRoom(result.Room)
	joinedPayload := protocol.RoomJoinedPayload{
		Room:         roomInfo,
		Participant:  participantSummary(*result.Participant),
		Participants: participants,
		ICEServers:   h.ice.ServersFor(claims.UserID),
	}
	if msg, err := protocol.New(protocol.EventRoomJoined, joinedPayload); err == nil {
		client.enqueueMessage(msg)
	}

	// Notify the existing peer that this participant joined/reconnected.
	joinedEvent, err := protocol.New(protocol.EventRoomParticipantJoined, protocol.RoomParticipantJoinedPayload{
		Room:        roomInfo,
		Participant: participantSummary(*result.Participant),
		Reconnected: result.Reconnected,
	})
	if err == nil {
		h.broadcastMessage(client.roomID, "", client.id, joinedEvent)
	}

	// Flush ICE candidates that arrived before this participant joined.
	if queued, err := h.rooms.DrainQueuedICE(ctx, client.roomID, client.role); err == nil {
		for _, item := range queued {
			if msg, err := protocol.New(protocol.EventICECandidate, item.Payload); err == nil {
				client.enqueueMessage(msg)
			}
		}
	}

	client.logger.Info("room joined", "user_id", claims.UserID, "role", claims.Role, "room_id", claimRoomID(claims), "interview_id", claims.InterviewID)
}

func (h *Hub) handleLeaveRoom(client *Client) {
	if !h.requireAuthenticated(client) {
		return
	}
	if !client.joined.Load() {
		return
	}
	client.joined.Store(false)
	h.leaveRoom(client, "left")
}

func (h *Hub) leaveRoom(client *Client, reason string) {
	claims := client.claims.Load()
	if claims == nil {
		return
	}
	role, ok := rooms.NormalizeRole(claims.Role)
	if !ok {
		return
	}
	h.mu.Lock()
	if roomClients := h.byRoom[claims.RoomID]; roomClients != nil {
		if roomClients[role] == client {
			delete(roomClients, role)
		}
		if len(roomClients) == 0 {
			delete(h.byRoom, claims.RoomID)
		}
	}
	h.mu.Unlock()

	ctx, cancel := requestContext()
	defer cancel()
	participant, left, err := h.rooms.Leave(ctx, claims.RoomID, role, client.id, reason)
	if err != nil || !left || participant == nil {
		return
	}
	room, _ := h.rooms.GetRoom(ctx, claims.RoomID)
	roomInfo := protocol.RoomInfo{ID: claims.RoomID, InterviewID: claims.InterviewID}
	if room != nil {
		roomInfo = roomInfoFromRoom(room)
	}
	msg, err := protocol.New(protocol.EventRoomParticipantLeft, protocol.RoomParticipantLeftPayload{
		Room:        roomInfo,
		Participant: participantSummary(*participant),
		Reason:      reason,
	})
	if err == nil {
		h.broadcastMessage(claims.RoomID, "", client.id, msg)
	}
	client.logger.Info("room left", "user_id", claims.UserID, "role", claims.Role, "room_id", claims.RoomID, "reason", reason)
}

func (h *Hub) handleSDPRelay(client *Client, event string, raw json.RawMessage) {
	if !h.requireJoined(client) {
		return
	}
	payload, err := protocol.DecodePayload[protocol.SDPPayload](raw)
	if err != nil {
		client.sendError("invalid_payload", "Invalid SDP payload.")

		return
	}
	sdp := strings.TrimSpace(payload.SDP)
	if sdp == "" || len(sdp) > h.cfg.MaxOfferBytes {
		client.sendError("invalid_sdp", "SDP description is empty or too large.")

		return
	}
	expectedType := "offer"
	if event == protocol.EventAnswer {
		expectedType = "answer"
	}
	if payload.Type != "" && payload.Type != expectedType {
		client.sendError("invalid_payload", "SDP type does not match event type.")

		return
	}
	claims := client.claims.Load()
	peerRole := rooms.OtherRole(client.role)
	checkCtx, checkCancel := requestContext()
	connected, err := h.rooms.IsConnected(checkCtx, claims.RoomID, peerRole)
	checkCancel()
	if err != nil || !connected {
		client.sendError("peer_unavailable", "The other participant is not connected yet.")

		return
	}
	msg, err := protocol.New(event, protocol.RelayPayload{
		From: client.summary(),
		SDP:  sdp,
		Type: expectedType,
	})
	if err != nil {
		return
	}
	h.broadcastMessage(claims.RoomID, string(peerRole), "", msg)
}

func (h *Hub) handleICERelay(client *Client, raw json.RawMessage) {
	if !h.requireJoined(client) {
		return
	}
	payload, err := protocol.DecodePayload[protocol.ICEPayload](raw)
	if err != nil {
		client.sendError("invalid_payload", "Invalid ICE candidate payload.")

		return
	}
	if len(payload.Candidate) > 8192 {
		client.sendError("invalid_payload", "ICE candidate is too large.")

		return
	}
	trimmedCandidate := strings.TrimSpace(string(payload.Candidate))
	if trimmedCandidate != "" && trimmedCandidate != "null" {
		var candidate string
		if err := json.Unmarshal(payload.Candidate, &candidate); err != nil || len(candidate) > 4096 {
			client.sendError("invalid_payload", "ICE candidate must be a string or null.")

			return
		}
	}
	if payload.SDPMid != nil && len(*payload.SDPMid) > 128 {
		client.sendError("invalid_payload", "sdpMid is too long.")

		return
	}
	if payload.UsernameFragment != nil && len(*payload.UsernameFragment) > 256 {
		client.sendError("invalid_payload", "usernameFragment is too long.")

		return
	}

	relay := protocol.RelayPayload{
		From:             client.summary(),
		Candidate:        payload.Candidate,
		SDPMid:           payload.SDPMid,
		SDPMLineIndex:    payload.SDPMLineIndex,
		UsernameFragment: payload.UsernameFragment,
	}
	relayRaw, err := json.Marshal(relay)
	if err != nil {
		return
	}

	claims := client.claims.Load()
	peerRole := rooms.OtherRole(client.role)
	ctx, cancel := requestContext()
	defer cancel()
	connected, err := h.rooms.IsConnected(ctx, claims.RoomID, peerRole)
	if err != nil || !connected {
		if err := h.rooms.QueueICE(ctx, claims.RoomID, client.role, peerRole, relayRaw); err != nil {
			client.logger.Warn("queue ICE candidate failed", "room_id", claims.RoomID, "error", err)
		}

		return
	}
	msg, err := protocol.New(protocol.EventICECandidate, json.RawMessage(relayRaw))
	if err != nil {
		return
	}
	h.broadcastMessage(claims.RoomID, string(peerRole), "", msg)
}

func (h *Hub) handleRenegotiation(client *Client, raw json.RawMessage) {
	if !h.requireJoined(client) {
		return
	}
	var payload protocol.RenegotiationPayload
	if len(strings.TrimSpace(string(raw))) > 0 && strings.TrimSpace(string(raw)) != "null" {
		decoded, err := protocol.DecodePayload[protocol.RenegotiationPayload](raw)
		if err != nil {
			client.sendError("invalid_payload", "Invalid renegotiation payload.")

			return
		}
		payload = decoded
	}
	payload.Reason = strings.TrimSpace(payload.Reason)
	if len(payload.Reason) > 120 {
		client.sendError("invalid_payload", "Renegotiation reason is too long.")

		return
	}
	claims := client.claims.Load()
	peerRole := rooms.OtherRole(client.role)
	ctx, cancel := requestContext()
	defer cancel()
	connected, err := h.rooms.IsConnected(ctx, claims.RoomID, peerRole)
	if err != nil || !connected {
		client.sendError("peer_unavailable", "The other participant is not connected yet.")

		return
	}
	msg, err := protocol.New(protocol.EventRenegotiation, protocol.RelayPayload{From: client.summary(), Reason: payload.Reason})
	if err != nil {
		return
	}
	h.broadcastMessage(claims.RoomID, string(peerRole), "", msg)
}

func (h *Hub) handleConnectionState(client *Client, raw json.RawMessage, ice bool) {
	if !h.requireJoined(client) {
		return
	}
	payload, err := protocol.DecodePayload[protocol.ConnectionStatePayload](raw)
	if err != nil {
		client.sendError("invalid_payload", "Invalid connection state payload.")

		return
	}
	state := strings.ToLower(strings.TrimSpace(payload.State))
	if state == "" || len(state) > 32 {
		client.sendError("invalid_payload", "Invalid connection state.")

		return
	}
	claims := client.claims.Load()
	ctx, cancel := requestContext()
	defer cancel()
	pcState, iceState := state, ""
	if ice {
		pcState, iceState = "", state
	}
	participant, room, err := h.rooms.UpdateConnectionState(ctx, claims.RoomID, client.role, client.id, pcState, iceState)
	if err != nil {
		if !errors.Is(err, rooms.ErrConnectionMismatch) && !errors.Is(err, rooms.ErrRoomNotFound) {
			client.logger.Warn("update connection state failed", "error", err)
		}

		return
	}
	if room != nil && state == "failed" {
		reason := "connection_failed"
		if ice {
			reason = "ice_connection_failed"
		}
		h.rooms.PublishConnectionFailed(room, participant, reason)
	}
	peerRole := rooms.OtherRole(client.role)
	connected, err := h.rooms.IsConnected(ctx, claims.RoomID, peerRole)
	if err != nil || !connected {
		return
	}
	event := protocol.EventConnectionStateChanged
	if ice {
		event = protocol.EventICEConnectionStateChanged
	}
	msg, err := protocol.New(event, protocol.RelayPayload{From: client.summary(), State: state})
	if err == nil {
		h.broadcastMessage(claims.RoomID, string(peerRole), "", msg)
	}
}

func (h *Hub) handleChat(client *Client, raw json.RawMessage) {
	if !h.requireJoined(client) {
		return
	}
	payload, err := protocol.DecodePayload[protocol.ChatMessagePayload](raw)
	if err != nil {
		client.sendError("invalid_payload", "Invalid chat message payload.")

		return
	}
	text := strings.TrimSpace(payload.Text)
	if text == "" {
		client.sendError("invalid_message", "Message cannot be empty.")

		return
	}
	if !utf8.ValidString(text) || strings.ContainsRune(text, 0) || utf8.RuneCountInString(text) > h.cfg.MaxChatMessageRunes {
		client.sendError("message_too_long", fmt.Sprintf("Chat messages are limited to %d characters.", h.cfg.MaxChatMessageRunes))

		return
	}
	if !client.chatLimiter.Allow() {
		h.metrics.RateLimited.Add(1)
		client.sendError("rate_limited", "You are sending messages too quickly.")

		return
	}
	messageID := strings.TrimSpace(payload.MessageID)
	if messageID == "" || len(messageID) > 64 {
		messageID = uuid.NewString()
	}
	claims := client.claims.Load()
	ctx, cancel := requestContext()
	defer cancel()
	sequence, err := h.rooms.NextChatSequence(ctx, claims.RoomID)
	if err != nil {
		client.sendError("room_unavailable", "The interview room is no longer available.")

		return
	}
	outboundMsg, err := protocol.New(protocol.EventChatMessage, protocol.ChatMessageOutbound{
		MessageID: messageID,
		From:      client.summary(),
		Text:      text,
		Sequence:  sequence,
		SentAt:    time.Now().UTC().Format(time.RFC3339Nano),
	})
	if err != nil {
		return
	}
	h.broadcastMessage(claims.RoomID, "", "", outboundMsg)
}

func (h *Hub) handleEndInterview(client *Client, raw json.RawMessage) {
	if !h.requireJoined(client) {
		return
	}
	if client.role != rooms.RoleRecruiter {
		client.sendError("forbidden", "Only the recruiter can end the interview.")

		return
	}
	reason := "ended"
	if len(strings.TrimSpace(string(raw))) > 0 && strings.TrimSpace(string(raw)) != "null" {
		if payload, err := protocol.DecodePayload[protocol.EndInterviewPayload](raw); err == nil && strings.TrimSpace(payload.Reason) != "" {
			reason = strings.TrimSpace(payload.Reason)
			if len(reason) > 80 {
				reason = reason[:80]
			}
		}
	}
	claims := client.claims.Load()
	ctx, cancel := requestContext()
	defer cancel()
	if _, err := h.rooms.CloseRoom(ctx, claims.RoomID, reason, true); err != nil {
		client.sendError("room_unavailable", "The interview room is no longer available.")

		return
	}
	h.announceRoomClosed(claims.RoomID, reason)
}

// broadcastMessage sends a message to a room, either locally or through Redis pub/sub.
func (h *Hub) broadcastMessage(roomID, targetRole, excludeConnectionID string, msg protocol.Message) {
	raw, err := json.Marshal(msg)
	if err != nil {
		return
	}
	event := rooms.RoomEvent{
		OriginInstance:      h.cfg.InstanceID,
		RoomID:              roomID,
		TargetRole:          targetRole,
		ExcludeConnectionID: excludeConnectionID,
		Message:             raw,
	}
	if h.broker != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		err := h.broker.Publish(ctx, event)
		cancel()
		if err == nil {
			return
		}
		h.logger.Warn("redis event publish failed; falling back to local delivery", "room_id", roomID, "error", err)
	}
	h.deliverLocal(event)
}

func (h *Hub) deliverLocal(event rooms.RoomEvent) {
	var msg protocol.Message
	if err := json.Unmarshal(event.Message, &msg); err != nil {
		return
	}

	if msg.Type == protocol.EventRoomClosed {
		var payload protocol.RoomClosedPayload
		_ = json.Unmarshal(msg.Payload, &payload)
		h.mu.Lock()
		roomClients := h.byRoom[event.RoomID]
		targets := make([]*Client, 0, len(roomClients))
		for _, client := range roomClients {
			targets = append(targets, client)
			client.joined.Store(false)
		}
		delete(h.byRoom, event.RoomID)
		h.mu.Unlock()
		for _, client := range targets {
			client.sendThenClose(msg, 4000, payload.Reason)
		}

		return
	}

	h.mu.RLock()
	roomClients := h.byRoom[event.RoomID]
	targets := make([]*Client, 0, len(roomClients))
	for role, client := range roomClients {
		if event.TargetRole != "" && string(role) != event.TargetRole {
			continue
		}
		if event.ExcludeConnectionID != "" && client.id == event.ExcludeConnectionID {
			continue
		}
		targets = append(targets, client)
	}
	h.mu.RUnlock()

	for _, client := range targets {
		client.enqueueRaw(event.Message)
		if h.metrics != nil {
			h.metrics.MessagesOut.Add(1)
		}
	}
}

func (h *Hub) closeConnectionByID(connectionID string, code int, reason, eventType, eventReason string) {
	h.mu.Lock()
	client := h.clients[connectionID]
	if client == nil {
		h.mu.Unlock()
		return
	}
	claims := client.claims.Load()
	client.joined.Store(false)
	if claims != nil {
		if roomClients := h.byRoom[claims.RoomID]; roomClients != nil {
			for role, candidate := range roomClients {
				if candidate == client {
					delete(roomClients, role)
				}
			}
			if len(roomClients) == 0 {
				delete(h.byRoom, claims.RoomID)
			}
		}
	}
	h.mu.Unlock()

	if eventType == protocol.EventDisconnect {
		msg, _ := protocol.New(protocol.EventDisconnect, map[string]string{"reason": eventReason})
		client.sendThenClose(msg, code, reason)
		return
	}
	client.closeWithReason(reason, code)
}

func (h *Hub) announceRoomClosed(roomID, reason string) {
	msg, err := protocol.New(protocol.EventRoomClosed, protocol.RoomClosedPayload{RoomID: roomID, Reason: reason})
	if err != nil {
		return
	}
	raw, err := json.Marshal(msg)
	if err != nil {
		return
	}
	event := rooms.RoomEvent{
		OriginInstance: h.cfg.InstanceID,
		RoomID:         roomID,
		Message:        raw,
	}
	if h.broker != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		err := h.broker.Publish(ctx, event)
		cancel()
		if err == nil {
			return
		}
		h.logger.Warn("redis room_closed publish failed; closing local clients", "room_id", roomID, "error", err)
	}
	h.deliverLocal(event)
}

// CloseInterviewRooms closes all rooms for an interview and disconnects local clients.
func (h *Hub) CloseInterviewRooms(ctx context.Context, interviewID int64, reason string) (int, error) {
	closed, err := h.rooms.CloseInterview(ctx, interviewID, reason)
	if err != nil {
		return len(closed), err
	}
	for _, room := range closed {
		h.announceRoomClosed(room.ID, reason)
	}

	return len(closed), nil
}

// RevokeToken revokes a token JTI and disconnects matching local clients.
func (h *Hub) RevokeToken(ctx context.Context, jti string, ttl time.Duration) error {
	if err := h.rooms.RevokeToken(ctx, jti, ttl); err != nil {
		return err
	}
	h.mu.RLock()
	var targets []*Client
	for _, client := range h.clients {
		if claims := client.claims.Load(); claims != nil && claims.ID == jti {
			targets = append(targets, client)
		}
	}
	h.mu.RUnlock()
	for _, client := range targets {
		client.closeWithReason("token_revoked", 4003)
	}

	return nil
}

// CleanupExpired expires stale rooms and notifies connected clients.
func (h *Hub) CleanupExpired() int {
	closed := h.rooms.CleanupExpired(context.Background())
	for _, room := range closed {
		h.announceRoomClosed(room.ID, "expired")
	}

	return len(closed)
}

// Shutdown disconnects all clients with a going-away close frame.
func (h *Hub) Shutdown() {
	h.shuttingDown.Store(true)
	h.mu.Lock()
	clients := make([]*Client, 0, len(h.clients))
	for _, client := range h.clients {
		clients = append(clients, client)
	}
	h.mu.Unlock()
	for _, client := range clients {
		msg, _ := protocol.New(protocol.EventDisconnect, map[string]string{"reason": "server_shutdown"})
		client.sendThenClose(msg, websocket.CloseGoingAway, "server shutdown")
	}
}

func (h *Hub) ActiveConnections() int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	return len(h.clients)
}

func requestContext() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), 5*time.Second)
}

func roomError(err error) (string, string) {
	switch {
	case errors.Is(err, rooms.ErrInterviewRevoked):
		return "interview_ended", "This interview is no longer available."
	case errors.Is(err, rooms.ErrRoomClosed):
		return "room_closed", "This interview room has been closed."
	case errors.Is(err, rooms.ErrRoomExpired):
		return "room_expired", "This interview room has expired."
	case errors.Is(err, rooms.ErrRoomFull):
		return "room_full", "This interview room already has two participants."
	case errors.Is(err, rooms.ErrForbidden):
		return "forbidden", "You are not authorized to join this interview room."
	case errors.Is(err, rooms.ErrInvalidRole):
		return "invalid_role", "Invalid participant role."
	default:
		return "room_unavailable", "Could not join the interview room."
	}
}

func participantSummary(participant rooms.Participant) protocol.ParticipantSummary {
	return protocol.ParticipantSummary{
		UserID:    participant.UserID,
		Name:      participant.Name,
		Role:      string(participant.Role),
		Connected: participant.Connected,
	}
}

func roomInfoFromRoom(room *rooms.Room) protocol.RoomInfo {
	if room == nil {
		return protocol.RoomInfo{MaxParticipants: rooms.MaxParticipants}
	}

	return protocol.RoomInfo{
		ID:              room.ID,
		InterviewID:     room.InterviewID,
		MaxParticipants: rooms.MaxParticipants,
		ExpiresAt:       room.ExpiresAt.UTC().Format(time.RFC3339),
	}
}

func claimRoomID(claims *auth.Claims) string {
	if claims == nil {
		return ""
	}

	return claims.RoomID
}

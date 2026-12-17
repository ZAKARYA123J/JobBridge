# JobBridge Video Interview Server

Independent Go service for **one-to-one real-time video interviews** in JobBridge.

- Laravel remains the authentication and interview source of truth (Sanctum + RS256 interview access tokens).
- Go handles WebSocket signaling, room lifecycle, participant presence, ICE/TURN configuration, in-call chat, reconnection and Laravel lifecycle webhooks.
- Audio and video flow **peer-to-peer between browsers** using native `RTCPeerConnection`. No media frames are sent through WebSockets.
- The architecture keeps the signaling/transport boundary isolated so a future Pion-based SFU can be added without changing Laravel or the HTTP contract.

> Privacy: calls are not recorded by default. Any future recording feature must require explicit consent and appropriate retention/privacy controls.

---

## Architecture

```text
React 19 (browser)
  │  1. POST /api/interviews/{id}/video-token (Sanctum bearer token)
  ▼
Laravel API ── 2. short-lived RS256 JWT ──► React
  │                                           │
  │ signed internal HTTP (HMAC)              │ 3. WSS /ws + token authenticate
  │ cancel/close/revoke                       │ 4. join_room, offer/answer/ICE, chat
  ▼                                           ▼
Go video-server ◄──── Redis (optional room state/presence + pub/sub) ────► other Go instances
  │
  │ signed webhooks (HMAC)
  ▼
Laravel /api/internal/video-events  (participant.joined/left, interview.started/ended, connection.failed)
```

### Go package layout

```text
video-server/
├── cmd/server/                 # entry point, graceful shutdown
├── internal/
│   ├── config/                 # env configuration
│   ├── auth/                   # RS256 JWT verification + claim validation
│   ├── signaling/              # WebSocket hub/client, signaling state machine
│   ├── rooms/                  # room manager, memory/Redis store, pub/sub broker
│   ├── webrtc/                 # ICE/TURN config (Pion ICEServer types), future SFU boundary
│   ├── events/                 # signed Laravel webhook dispatcher
│   ├── middleware/             # internal HMAC auth, recovery, logging, security headers
│   ├── httpapi/                # health, readiness, metrics, internal API
│   ├── protocol/               # strict JSON envelope + payload validation
│   ├── signature/              # shared HMAC canonical signing helper
│   └── metrics/                # lightweight Prometheus text metrics
├── tests/                      # auth, rooms, signaling, security, webhook, ICE tests
├── keys/                       # public key mount point (never commit PEM keys)
├── coturn/                     # Coturn production configuration example
├── deploy/nginx/               # WSS/TLS reverse proxy example
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Authentication and Authorization

1. The user authenticates with Laravel Sanctum (unchanged).
2. React calls `POST /api/interviews/{interview}/video-token`.
3. Laravel checks that the user is:
   - the candidate who owns the interview application, or
   - a recruiter/admin who manages the offer's organization.
4. Laravel rejects non-`ONLINE` interviews and interviews that are cancelled, declined, completed, or already ended.
5. Laravel signs a short-lived (default 300s) **RS256 JWT**:
   - `iss`, `aud`, `sub`, `iat`, `nbf`, `exp`, `jti`
   - `user_id`, `interview_id`, `room_id` (`interview-{id}`), `role` (`candidate` | `recruiter`), `name`
6. React connects to `ws(s)://.../ws`, sends `authenticate { token }` as its first message.
7. Go verifies signature, issuer/audience, expiry, `jti`, nonce/claims shape, checks token/interview revocation, then authorizes the room using **only verified claims**.
8. Clients cannot choose a room ID or role. `join_room` rejects arbitrary fields such as `room_id`.
9. Duplicate connections for the same participant replace the previous connection (`superseded` close code `4002`).
10. Laravel ↔ Go server-to-server calls use HMAC-SHA256 signatures with a timestamp header. Laravel Sanctum credentials are never sent to Go.

### Revocation

- `POST /internal/v1/interviews/{interviewID}/close` (HMAC-signed) closes all rooms for an interview, revokes interview access, and disconnects clients with `room_closed`.
- `POST /internal/v1/revoke-token` (HMAC-signed) revokes a specific JWT `jti` and disconnects matching clients.
- Laravel calls the close endpoint when an interview is cancelled, declined, rescheduled, deleted, or ended.
- Go alerts Laravel of `interview.ended`; Laravel marks the interview completed and stores timestamps.

### Internal request signature

Canonical input for both directions:

```text
<unix_timestamp>\n<METHOD>\n<path>\n<raw_body>
```

Headers:

```text
X-JobBridge-Timestamp: <unix seconds>
X-JobBridge-Signature: sha256=<hex hmac>
X-JobBridge-Event: <event type>        # webhooks
X-JobBridge-Delivery: <event id>       # webhooks
```

Replay protection: timestamps older/newer than 5 minutes are rejected (configurable for Laravel webhooks).

---

## Configuration

Copy `video-server/.env.example` to `video-server/.env` and set values. Never commit secrets.

Required / important variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP listen port (default `8080`) |
| `ENVIRONMENT` | `development` / `production` (JSON logs in production) |
| `JWT_PUBLIC_KEY_PATH` | Path to Laravel's RSA **public** key PEM |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Must match Laravel `VIDEO_JWT_ISSUER` / `VIDEO_JWT_AUDIENCE` |
| `REDIS_URL` | Optional Redis for shared room state/presence and cross-instance signaling |
| `STUN_URL` | Comma-separated STUN URLs |
| `TURN_URL` | Comma-separated TURN/TURNS URLs |
| `TURN_SHARED_SECRET` | Coturn REST auth shared secret; enables time-limited credentials |
| `TURN_USERNAME`, `TURN_CREDENTIAL` | Static TURN fallback credentials (prefer shared secret) |
| `LARAVEL_INTERNAL_URL` | Laravel base URL for signed webhooks |
| `LARAVEL_WEBHOOK_SECRET` | Shared HMAC secret for Laravel ↔ Go internal APIs |
| `ALLOWED_ORIGINS` | Comma-separated allowed browser origins for WS |
| `ROOM_TTL`, `EMPTY_ROOM_GRACE`, `REVOCATION_TTL` | Room lifecycle and cleanup |
| `MAX_CONNECTIONS`, `MAX_CONNECTIONS_PER_IP`, `MAX_MESSAGE_BYTES` | Connection/message limits |
| `MESSAGE_RATE_*`, `CHAT_RATE_*` | Per-connection rate limits |

Laravel `.env` variables:

```env
VIDEO_JWT_ISSUER=jobbridge-video
VIDEO_JWT_AUDIENCE=jobbridge-video
VIDEO_JWT_TTL=300
VIDEO_JWT_PRIVATE_KEY_PATH=storage/keys/video-jwt-private.pem
VIDEO_SERVER_WS_URL=ws://localhost:8080/ws
VIDEO_SERVER_INTERNAL_URL=http://localhost:8080
VIDEO_WEBHOOK_SECRET=<same value as LARAVEL_WEBHOOK_SECRET>
VIDEO_WEBHOOK_TOLERANCE=300
```

Frontend optional fallback (`frontEnd/.env`):

```env
VITE_VIDEO_WS_URL=ws://localhost:8080/ws
```

The token response includes `websocket_url`; the frontend uses it first.

---

## Local Development

### 1. Generate signing keys (RS256)

```bash
./video-server/scripts/generate-dev-keys.sh
```

This creates:
- `backend/storage/keys/video-jwt-private.pem` (Laravel only, chmod 600, gitignored)
- `video-server/keys/public.pem` (Go public key, gitignored)

### 2. Migrate the Laravel database

```bash
cd backend
php artisan migrate
```

Adds `video_room_id`, `video_started_at`, `video_ended_at` to `interviews`.

Configure `backend/.env` with the variables above (use a random long value for `VIDEO_WEBHOOK_SECRET`).

### 3. Start the Go service

```bash
cd video-server
cp .env.example .env
# edit .env: JWT_PUBLIC_KEY_PATH=./keys/public.pem, LARAVEL_WEBHOOK_SECRET, etc.
go run ./cmd/server
```

For local development without Redis or Coturn, leave `REDIS_URL=` empty and `TURN_*` empty (STUN only is enough on many local networks).

> Note: this repository's Laravel setup sometimes runs `turso dev` (sqld) on port `8080`. If so, run the Go service on `PORT=8081` and set Laravel `VIDEO_SERVER_WS_URL=ws://localhost:8081/ws` and `VIDEO_SERVER_INTERNAL_URL=http://127.0.0.1:8081`.

### 4. Start Laravel and React

```bash
cd backend && php artisan serve
cd frontEnd && npm run dev
```

### 5. Manual browser-to-browser verification

1. Login as a recruiter, schedule an **ONLINE** interview for an application (or accept as candidate).
2. Open `/interviews` as recruiter and click **Join video interview**.
3. Open the same interview in a second browser profile/incognito window as the candidate and click **Join video interview**.
4. Verify:
   - both see local preview and remote video/audio;
   - mute/camera toggles work;
   - camera/microphone device selectors switch tracks;
   - screen share starts/stops and restores camera;
   - chat messages appear in order for both participants;
   - connection quality/status and timer update;
   - recruiter **End interview** closes both sides and marks the interview completed on `/interviews`;
   - stopping the Go server shows reconnecting UI and recovers when restarted;
   - disconnecting/reloading one participant allows automatic renegotiation on rejoin;
   - a third user or non-participant gets 403 from Laravel token endpoint;
   - a second tab for the same participant replaces the first (`superseded`).
5. For NAT traversal across networks, configure TURN/Coturn and confirm ICE candidates include relay candidates in browser devtools (`chrome://webrtc-internals`).

Automated tests cover signaling/auth/rooms/webhooks/protocol; no browser automation dependency is added to the project.

---

## Docker & Production Deployment

Components are independently deployable:

1. Laravel backend
2. React frontend
3. Go video signaling server
4. Coturn TURN server
5. Redis (optional/recommended for multiple Go instances)

### Docker Compose

```bash
cd video-server
cp .env.example .env
# For compose, set JWT_PUBLIC_KEY_PATH=/app/keys/public.pem, REDIS_URL=redis://redis:6379/0
# Set LARAVEL_INTERNAL_URL=http://host.docker.internal:8000 (Linux: host gateway / private network URL)
docker compose up --build
```

The compose file includes Redis, the Go service, and Coturn. For production Coturn, prefer host networking or explicit public port exposure and use `coturn/turnserver.conf.example` with TLS certificates and a strong `TURN_SHARED_SECRET` shared with the Go service.

### TLS/WSS

Never expose plain `ws://` in production. Terminate TLS at a reverse proxy such as `deploy/nginx/video-server.conf`:

- expose `443` for WSS (`/ws`), redirect HTTP to HTTPS;
- keep `/internal/*` on a private network only;
- keep `/metrics` restricted to monitoring networks;
- set `ALLOWED_ORIGINS` to your exact frontend origin(s).

### Coturn time-limited credentials

The Go service generates Coturn REST credentials per authenticated user:

```text
username   = <expiry_unix>:<user_id>
credential = base64(HMAC-SHA1(TURN_SHARED_SECRET, username))
```

Credentials are returned inside the authenticated WebSocket payload (`ice_servers`), never hardcoded or exposed in public config. Coturn must run with `use-auth-secret` / `static-auth-secret` matching `TURN_SHARED_SECRET`.

### Multi-instance / Redis

When `REDIS_URL` is configured:

- room state and participant presence are stored in Redis with TTLs;
- signaling events are relayed through Redis Pub/Sub (`jobbridge:video:events`);
- revocation lists are shared;
- client WebSocket sessions can reconnect to another instance and rejoin using a fresh Laravel token.

For sticky-session simplicity you can still route the same room to the same instance; Redis ensures state/presence remains consistent either way.

### Key management

- Keep `video-jwt-private.pem` only on Laravel servers; mount/read as a secret, `chmod 600`.
- Distribute only `public.pem` to Go instances (read-only mount).
- Rotate keys by deploying a new public key to Go, then switching Laravel's private key/issuer override during a deploy window. Keep old tokens short-lived (5 min) for smooth rotation.

---

## HTTP Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/healthz` | public | Liveness + connection count |
| `GET` | `/readyz` | public | Readiness + store ping (`memory`/`redis`) |
| `GET` | `/metrics` | public (restrict in prod) | Prometheus text metrics |
| `GET` | `/ws` | JWT inside WS `authenticate` | WebSocket signaling |
| `POST` | `/internal/v1/interviews/{id}/close` | HMAC | Laravel closes/revokes an interview |
| `POST` | `/internal/v1/revoke-token` | HMAC | Laravel revokes a token `jti` |

Laravel endpoints added:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/interviews/{interview}` | Sanctum | Authorized interview detail for call page |
| `POST` | `/api/interviews/{interview}/video-token` | Sanctum | Issue short-lived interview token |
| `POST` | `/api/internal/video-events` | HMAC | Signed Go webhooks |

---

## WebSocket Signaling Protocol

Every message is JSON:

```json
{
  "type": "offer",
  "id": "uuid",
  "timestamp": "2026-12-17T10:00:00Z",
  "payload": { "...": "..." }
}
```

Incoming messages are strictly validated (unknown top-level/payload fields, oversized messages, invalid states, invalid roles, oversized chat/SDP/ICE are rejected). Connection events: `connect`, `authenticate`, `authenticated`, `authentication_failed`, `disconnect`, `heartbeat`, `heartbeat_ack`.

### Lifecycle

1. Server sends `connect` with connection ID, heartbeat interval, auth timeout.
2. Client sends `authenticate { token }` (must be first, within `AUTH_TIMEOUT`).
3. Server replies `authenticated { user, interview_id, room_id, expires_at, ice_servers, heartbeat_interval_ms }` or `authentication_failed` and closes with code `4001`.
4. Client sends `join_room {}`.
5. Server replies `room_joined { room, participant, participants, ice_servers }`.
6. Existing peer receives `room_participant_joined { room, participant, reconnected }`.
7. Signaling relay:
   - `offer { sdp, type: "offer" }`, `answer { sdp, type: "answer" }`
   - `ice_candidate { candidate, sdpMid, sdpMLineIndex, usernameFragment }` — buffered server-side when the peer has not joined yet
   - `renegotiation { reason: "screen_share_started" | "screen_share_stopped" | "ice_restart_request" | "renegotiate" }`
   - `connection_state_changed { state }`, `ice_connection_state_changed { state }`
8. Chat: `chat_message { text, message_id? }` → server broadcasts `chat_message { message_id, from, text, sequence, sent_at }` to both participants with a monotonic per-room sequence. Max 2000 chars/runes and rate-limited.
9. Leave/close:
   - `leave_room` → peer receives `room_participant_left`; connection stays authenticated
   - `end_interview` (recruiter only) → `room_closed { room_id, reason }`, both connections close with code `4000`
   - internal close/janitor expiry → `room_closed`
10. Disconnect handling: peer disconnected updates presence; room stays open for reconnect grace; empty rooms are cleaned after `EMPTY_ROOM_GRACE`; rooms expire after `ROOM_TTL`.

### Close codes

| Code | Meaning |
| --- | --- |
| `4000` | Room closed (ended/expired/revoked) |
| `4001` | Authentication failed/timeout |
| `4002` | Superseded by another connection for the same participant |
| `4003` | Token revoked |

---

## Room Rules

- Max 2 participants: one `candidate`, one `recruiter` per room (`interview-{id}`).
- Candidate cannot join another candidate's interview: Laravel only signs the owning candidate; Go additionally binds the role slot to the verified `user_id`.
- Recruiter must manage the offer organization; Laravel enforces before token issuance.
- Room cannot be joined after interview ended/cancelled/declined/completed or after room close/revocation.
- Duplicate connection for the same participant replaces older connection.
- Unauthorized role/room override is ignored/rejected; claims are authoritative.

---

## Security Checklist

- TLS/WSS only in production (reverse proxy config included).
- RS256 asymmetric JWT verification with issuer/audience/expiry/jti/claim checks.
- Laravel Sanctum credentials never reach Go.
- HMAC-signed internal APIs/webhooks with timestamp freshness and constant-time comparison.
- WebSocket origin validation (`ALLOWED_ORIGINS`), connection/IP limits, message size limits, rate limiting, strict JSON schemas.
- No tokens or credentials logged; SDP/ICE payloads not logged.
- TURN credentials generated server-side and time-limited; secrets via env, never committed.
- No recording by default.
- Health, readiness, metrics, structured logs, graceful shutdown with configurable timeouts.

---

## Testing

```bash
# Go tests (auth, expiry, room limits, unauthorized access, WebSocket signaling,
# offer/answer/ICE, buffering, chat ordering, cleanup, reconnect, internal auth, webhooks, ICE/TURN)
cd video-server
go test ./...
go test -race ./...

# Laravel tests (token issuance/claims/permissions, webhook HMAC, internal close call)
cd ../backend
php artisan test --compact tests/Feature/VideoInterviewTest.php

# Frontend
cd ../frontEnd
npm run build
npm run lint
```

---

## Future SFU / Group Interviews

Current MVP uses browser-native P2P media with Go signaling only (`internal/webrtc/transport.go` describes the transport boundary). Pion WebRTC is already a dependency for ICE configuration types and future server-side media work. A group-interview/SFU phase can add a Pion `PeerConnection`/track-forwarding transport while keeping:

- Laravel token issuance and webhook contracts;
- same authenticated room/participant model;
- same signaling envelope with additional room-capacity rules.

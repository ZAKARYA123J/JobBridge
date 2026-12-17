package webrtc

import (
	"crypto/hmac"
	"crypto/sha1"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
	"time"

	pionwebrtc "github.com/pion/webrtc/v4"

	"github.com/jobbridge/video-server/internal/protocol"
)

// ICEConfig contains STUN/TURN configuration used to build client ICE servers.
type ICEConfig struct {
	STUNURLs         []string
	TURNURLs         []string
	TURNUsername     string
	TURNCredential   string
	TURNSharedSecret string
	TURNTTL          time.Duration
	Now              func() time.Time
}

// ServersFor returns ICE servers for a specific authenticated user.
// When TURN_SHARED_SECRET is configured, Coturn REST credentials are time-limited.
func (c ICEConfig) ServersFor(userID int64) []protocol.ICEServer {
	now := time.Now
	if c.Now != nil {
		now = c.Now
	}
	ttl := c.TURNTTL
	if ttl <= 0 {
		ttl = 4 * time.Hour
	}

	pionServers := make([]pionwebrtc.ICEServer, 0, 2)
	if len(c.STUNURLs) > 0 {
		pionServers = append(pionServers, pionwebrtc.ICEServer{URLs: append([]string(nil), c.STUNURLs...)})
	}
	if len(c.TURNURLs) > 0 {
		username, credential := c.turnCredentials(userID, now().Add(ttl))
		if username != "" && credential != "" {
			pionServers = append(pionServers, pionwebrtc.ICEServer{
				URLs:       append([]string(nil), c.TURNURLs...),
				Username:   username,
				Credential: credential,
			})
		}
	}

	result := make([]protocol.ICEServer, 0, len(pionServers))
	for _, server := range pionServers {
		entry := protocol.ICEServer{URLs: append([]string(nil), server.URLs...), Username: server.Username}
		if credential, ok := server.Credential.(string); ok {
			entry.Credential = credential
		}
		result = append(result, entry)
	}

	return result
}

func (c ICEConfig) turnCredentials(userID int64, expiry time.Time) (string, string) {
	if strings.TrimSpace(c.TURNSharedSecret) != "" {
		username := fmt.Sprintf("%d:%d", expiry.Unix(), userID)
		mac := hmac.New(sha1.New, []byte(c.TURNSharedSecret))
		mac.Write([]byte(username))
		credential := base64.StdEncoding.EncodeToString(mac.Sum(nil))

		return username, credential
	}
	if c.TURNUsername != "" && c.TURNCredential != "" {
		return c.TURNUsername, c.TURNCredential
	}

	return "", ""
}

// ParseTurnPortFromUsername helps tests and operators validate Coturn REST usernames.
func ParseTurnExpiry(username string) (int64, error) {
	parts := strings.SplitN(username, ":", 2)
	if len(parts) != 2 {
		return 0, fmt.Errorf("invalid coturn username")
	}
	expiry, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil {
		return 0, fmt.Errorf("invalid coturn username expiry: %w", err)
	}

	return expiry, nil
}

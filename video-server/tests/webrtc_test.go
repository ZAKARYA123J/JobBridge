package tests

import (
	"crypto/hmac"
	"crypto/sha1"
	"encoding/base64"
	"strings"
	"testing"
	"time"

	"github.com/jobbridge/video-server/internal/webrtc"
)

func TestICEServersGenerateTimeLimitedTurnCredentials(t *testing.T) {
	now := time.Unix(1_800_000_000, 0).UTC()
	config := webrtc.ICEConfig{
		STUNURLs:         []string{"stun:stun.example.test:3478"},
		TURNURLs:         []string{"turn:turn.example.test:3478?transport=udp", "turns:turn.example.test:5349"},
		TURNSharedSecret: "super-secret",
		TURNTTL:          2 * time.Hour,
		Now:              func() time.Time { return now },
	}

	servers := config.ServersFor(42)
	if len(servers) != 2 {
		t.Fatalf("expected stun + turn, got %+v", servers)
	}
	if servers[0].URLs[0] != "stun:stun.example.test:3478" {
		t.Fatalf("unexpected stun server: %+v", servers[0])
	}
	turn := servers[1]
	if len(turn.URLs) != 2 || !strings.HasPrefix(turn.URLs[0], "turn:") {
		t.Fatalf("unexpected turn server: %+v", turn)
	}
	expectedExpiry := now.Add(2 * time.Hour).Unix()
	expectedUsername := itoa(expectedExpiry) + ":42"
	if turn.Username != expectedUsername {
		t.Fatalf("expected username %q, got %q", expectedUsername, turn.Username)
	}
	mac := hmac.New(sha1.New, []byte("super-secret"))
	mac.Write([]byte(expectedUsername))
	expectedCredential := base64.StdEncoding.EncodeToString(mac.Sum(nil))
	if turn.Credential != expectedCredential {
		t.Fatalf("unexpected credential %q", turn.Credential)
	}
	expiry, err := webrtc.ParseTurnExpiry(turn.Username)
	if err != nil || expiry != expectedExpiry {
		t.Fatalf("parse expiry: %d err=%v", expiry, err)
	}
}

func TestICEServersFallbackToStaticTurnCredentials(t *testing.T) {
	config := webrtc.ICEConfig{
		TURNURLs:       []string{"turn:turn.example.test:3478"},
		TURNUsername:   "static-user",
		TURNCredential: "static-pass",
	}
	servers := config.ServersFor(7)
	if len(servers) != 1 || servers[0].Username != "static-user" || servers[0].Credential != "static-pass" {
		t.Fatalf("unexpected static turn credentials: %+v", servers)
	}
}

func TestICEServersOmitTurnWhenUnconfigured(t *testing.T) {
	servers := (webrtc.ICEConfig{STUNURLs: []string{"stun:stun.example.test"}}).ServersFor(1)
	if len(servers) != 1 {
		t.Fatalf("expected only STUN, got %+v", servers)
	}
}

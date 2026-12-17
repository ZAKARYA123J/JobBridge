package tests

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/jobbridge/video-server/internal/auth"
)

func TestJWTVerifierAcceptsValidTokenAndNormalizesRole(t *testing.T) {
	key := rsaKey(t)
	verifier := auth.NewVerifier(&key.PublicKey, "jobbridge-video", "jobbridge-video", 5*time.Second)
	token := signToken(t, key, func(claims *auth.Claims) {
		claims.Role = "CANDIDATE"
	})

	claims, err := verifier.Verify(token)
	if err != nil {
		t.Fatalf("expected valid token: %v", err)
	}
	if claims.UserID != 10 || claims.InterviewID != 5 || claims.RoomID != "interview-5" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
	if claims.Role != "candidate" {
		t.Fatalf("expected normalized candidate role, got %q", claims.Role)
	}
	if claims.ID == "" {
		t.Fatal("jti must be present")
	}
}

func TestJWTVerifierRejectsInvalidTokens(t *testing.T) {
	key := rsaKey(t)
	verifier := auth.NewVerifier(&key.PublicKey, "jobbridge-video", "jobbridge-video", 5*time.Second)

	cases := []struct {
		name   string
		mutate func(*auth.Claims)
		tamper bool
	}{
		{
			name: "expired",
			mutate: func(claims *auth.Claims) {
				claims.ExpiresAt = jwt.NewNumericDate(time.Now().Add(-2 * time.Minute))
				claims.IssuedAt = jwt.NewNumericDate(time.Now().Add(-3 * time.Minute))
				claims.NotBefore = jwt.NewNumericDate(time.Now().Add(-3 * time.Minute))
			},
		},
		{name: "wrong issuer", mutate: func(claims *auth.Claims) { claims.Issuer = "other" }},
		{name: "wrong audience", mutate: func(claims *auth.Claims) { claims.Audience = jwt.ClaimStrings{"other"} }},
		{name: "invalid role", mutate: func(claims *auth.Claims) { claims.Role = "admin" }},
		{name: "missing jti", mutate: func(claims *auth.Claims) { claims.ID = "" }},
		{name: "subject mismatch", mutate: func(claims *auth.Claims) { claims.Subject = "999" }},
		{name: "missing user id", mutate: func(claims *auth.Claims) { claims.UserID = 0 }},
		{name: "missing room", mutate: func(claims *auth.Claims) { claims.RoomID = "" }},
		{name: "tampered signature", tamper: true},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			token := signToken(t, key, testCase.mutate)
			if testCase.tamper {
				token = token[:len(token)-2] + "xx"
			}
			if _, err := verifier.Verify(token); err == nil {
				t.Fatal("expected token verification to fail")
			}
		})
	}
}

func TestJWTVerifierRejectsTokenSignedByDifferentKey(t *testing.T) {
	key := rsaKey(t)
	otherKey, err := generateTestKey()
	if err != nil {
		t.Fatal(err)
	}
	verifier := auth.NewVerifier(&key.PublicKey, "jobbridge-video", "jobbridge-video", 5*time.Second)
	token := signToken(t, otherKey, nil)
	if _, err := verifier.Verify(token); err == nil {
		t.Fatal("expected token from another key to be rejected")
	}
}

func TestLoadRSAPublicKeyFromPEM(t *testing.T) {
	key := rsaKey(t)
	path := filepath.Join(t.TempDir(), "public.pem")
	if err := os.WriteFile(path, publicKeyPEM(t, key), 0o600); err != nil {
		t.Fatal(err)
	}
	loaded, err := auth.LoadRSAPublicKey(path)
	if err != nil {
		t.Fatalf("load public key: %v", err)
	}
	if loaded.N.Cmp(key.PublicKey.N) != 0 {
		t.Fatal("loaded key does not match")
	}
}

func TestJWTVerifierRejectsEmptyToken(t *testing.T) {
	key := rsaKey(t)
	verifier := auth.NewVerifier(&key.PublicKey, "jobbridge-video", "jobbridge-video", 0)
	if _, err := verifier.Verify(" "); err == nil {
		t.Fatal("expected empty token to be rejected")
	}
}

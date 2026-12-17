package auth

import (
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// Claims are the Laravel-issued interview access token claims.
type Claims struct {
	UserID      int64  `json:"user_id"`
	InterviewID int64  `json:"interview_id"`
	RoomID      string `json:"room_id"`
	Role        string `json:"role"`
	Name        string `json:"name"`
	jwt.RegisteredClaims
}

// Verifier validates RS256 tokens using Laravel's public key.
type Verifier struct {
	key      *rsa.PublicKey
	issuer   string
	audience string
	leeway   time.Duration
	now      func() time.Time
}

// NewVerifier creates a verifier with the given public key and expected claims.
func NewVerifier(key *rsa.PublicKey, issuer, audience string, leeway time.Duration) *Verifier {
	return &Verifier{
		key:      key,
		issuer:   issuer,
		audience: audience,
		leeway:   leeway,
		now:      time.Now,
	}
}

// WithClock overrides the clock for deterministic tests.
func (v *Verifier) WithClock(now func() time.Time) *Verifier {
	v.now = now

	return v
}

// LoadRSAPublicKey loads a PKIX or PKCS#1 RSA public key from a PEM file.
func LoadRSAPublicKey(path string) (*rsa.PublicKey, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read jwt public key: %w", err)
	}

	return ParseRSAPublicKeyPEM(data)
}

// ParseRSAPublicKeyPEM parses PKIX or PKCS#1 RSA public key PEM bytes.
func ParseRSAPublicKeyPEM(data []byte) (*rsa.PublicKey, error) {
	block, _ := pem.Decode(data)
	if block == nil {
		return nil, errors.New("jwt public key is not valid PEM")
	}

	if key, err := x509.ParsePKIXPublicKey(block.Bytes); err == nil {
		rsaKey, ok := key.(*rsa.PublicKey)
		if !ok {
			return nil, errors.New("jwt public key is not RSA")
		}

		return rsaKey, nil
	}

	rsaKey, err := x509.ParsePKCS1PublicKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse jwt public key: %w", err)
	}

	return rsaKey, nil
}

// Verify parses and validates a JWT and its interview claims.
func (v *Verifier) Verify(tokenString string) (*Claims, error) {
	if strings.TrimSpace(tokenString) == "" {
		return nil, errors.New("token is required")
	}

	claims := &Claims{}
	parser := jwt.NewParser(
		jwt.WithValidMethods([]string{jwt.SigningMethodRS256.Alg()}),
		jwt.WithIssuer(v.issuer),
		jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(),
		jwt.WithIssuedAt(),
		jwt.WithLeeway(v.leeway),
		jwt.WithTimeFunc(v.now),
	)

	token, err := parser.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (any, error) {
		if token.Method != jwt.SigningMethodRS256 {
			return nil, fmt.Errorf("unexpected signing method: %s", token.Method.Alg())
		}

		return v.key, nil
	})
	if err != nil {
		return nil, fmt.Errorf("invalid token: %w", err)
	}
	if token == nil || !token.Valid {
		return nil, errors.New("invalid token")
	}

	if err := claims.Validate(); err != nil {
		return nil, err
	}

	return claims, nil
}

// Validate checks application-level claims beyond standard JWT validation.
func (c *Claims) Validate() error {
	if c.UserID <= 0 {
		return errors.New("user_id claim is required")
	}
	if c.InterviewID <= 0 {
		return errors.New("interview_id claim is required")
	}
	if strings.TrimSpace(c.RoomID) == "" || len(c.RoomID) > 128 {
		return errors.New("room_id claim is invalid")
	}
	if c.ID == "" || len(c.ID) > 128 {
		return errors.New("jti claim is required")
	}
	if c.Subject != strconv.FormatInt(c.UserID, 10) {
		return errors.New("sub claim must match user_id")
	}

	role := strings.ToLower(strings.TrimSpace(c.Role))
	if role != "candidate" && role != "recruiter" {
		return errors.New("role claim is invalid")
	}
	c.Role = role

	if len(c.Name) > 255 {
		c.Name = c.Name[:255]
	}

	return nil
}

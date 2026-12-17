package signature

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
	"strings"
	"time"
)

// HeaderTimestamp and HeaderSignature are used for internal HTTP requests and webhooks.
const (
	HeaderTimestamp = "X-JobBridge-Timestamp"
	HeaderSignature = "X-JobBridge-Signature"
	HeaderDelivery  = "X-JobBridge-Delivery"
	HeaderEvent     = "X-JobBridge-Event"
)

// Sign produces the canonical HMAC-SHA256 signature over:
//
//	timestamp + "\n" + METHOD + "\n" + path + "\n" + rawBody
func Sign(secret string, timestamp int64, method, path string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(strconv.FormatInt(timestamp, 10)))
	mac.Write([]byte("\n"))
	mac.Write([]byte(strings.ToUpper(method)))
	mac.Write([]byte("\n"))
	mac.Write([]byte(path))
	mac.Write([]byte("\n"))
	mac.Write(body)

	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

// Verify validates a signature header and timestamp freshness.
func Verify(secret string, timestamp int64, method, path string, body []byte, header string, tolerance time.Duration, now time.Time) bool {
	if secret == "" || header == "" || timestamp <= 0 {
		return false
	}

	requestTime := time.Unix(timestamp, 0)
	if tolerance > 0 {
		diff := now.Sub(requestTime)
		if diff < 0 {
			diff = -diff
		}
		if diff > tolerance {
			return false
		}
	}

	expected := Sign(secret, timestamp, method, path, body)

	return hmac.Equal([]byte(expected), []byte(header))
}

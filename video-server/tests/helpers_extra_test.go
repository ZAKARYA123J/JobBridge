package tests

import (
	"crypto/rand"
	"crypto/rsa"
)

func generateTestKey() (*rsa.PrivateKey, error) {
	return rsa.GenerateKey(rand.Reader, 2048)
}

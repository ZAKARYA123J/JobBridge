package tests

import (
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func jwtExpiry(offset time.Duration) *jwt.NumericDate {
	return jwt.NewNumericDate(time.Now().Add(offset))
}

package utils

import (
	"github.com/golang-jwt/jwt/v5"
	"testing"
	"time"
)

func TestTokenBoundary(t *testing.T) {
	t.Setenv("JWT_SECRET", "")
	if _, err := GenerateToken("buyer"); err == nil {
		t.Fatal("missing secret accepted")
	}
	t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
	token, err := GenerateToken("buyer")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = ValidateToken(token); err != nil {
		t.Fatal(err)
	}
	for name, claims := range map[string]jwt.MapClaims{
		"missing expiry":   {"user_id": "buyer"},
		"expired":          {"user_id": "buyer", "exp": time.Now().Add(-time.Hour).Unix()},
		"missing identity": {"exp": time.Now().Add(time.Hour).Unix()},
	} {
		signed, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(getJWTSecret())
		if _, err := ValidateToken(signed); err == nil {
			t.Errorf("%s accepted", name)
		}
	}
	signed, _ := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.MapClaims{"user_id": "buyer", "exp": time.Now().Add(time.Hour).Unix()}).SignedString(getJWTSecret())
	if _, err := ValidateToken(signed); err == nil {
		t.Fatal("HS512 accepted")
	}
}

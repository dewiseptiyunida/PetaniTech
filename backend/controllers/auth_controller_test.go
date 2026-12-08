package controllers

import (
	"context"
	"errors"
	"testing"

	"github.com/gin-gonic/gin/binding"
	"google.golang.org/api/idtoken"
)

func TestRegisterPasswordMinimumLength(t *testing.T) {
	input := RegisterInput{
		FirstName: "Buyer",
		Email:     "buyer@example.com",
		Password:  "12345678",
	}
	if err := binding.Validator.ValidateStruct(input); err != nil {
		t.Fatalf("8-character password should be accepted: %v", err)
	}

	input.Password = "1234567"
	if err := binding.Validator.ValidateStruct(input); err == nil {
		t.Fatal("7-character password should be rejected")
	}
}

func TestValidateGoogleIDTokenRequiresClientID(t *testing.T) {
	t.Setenv("GOOGLE_CLIENT_ID", "")

	_, err := validateGoogleIDToken(context.Background(), "unused")
	if !errors.Is(err, errGoogleClientIDMissing) {
		t.Fatalf("error = %v, want missing client ID error", err)
	}
}

func TestGoogleUserFromVerifiedPayload(t *testing.T) {
	payload := &idtoken.Payload{
		Subject: "google-subject",
		Claims: map[string]interface{}{
			"email":          "Buyer@Example.com",
			"email_verified": true,
			"name":           "Petani Buyer",
			"picture":        "https://example.com/avatar.png",
		},
	}

	user, err := googleUserFromPayload(payload)
	if err != nil {
		t.Fatal(err)
	}
	if user.Email != "buyer@example.com" {
		t.Errorf("email = %q, want normalized email", user.Email)
	}
	if user.FirstName != "Petani" || user.LastName != "Buyer" {
		t.Errorf("name = %q %q, want Petani Buyer", user.FirstName, user.LastName)
	}
	if user.Role != "user" || user.Status != "active" {
		t.Errorf("role/status = %q/%q, want user/active", user.Role, user.Status)
	}
	if user.Avatar != "https://example.com/avatar.png" {
		t.Errorf("avatar = %q, want Google profile image", user.Avatar)
	}
}

func TestGoogleUserFromPayloadRejectsUnverifiedEmail(t *testing.T) {
	payload := &idtoken.Payload{
		Subject: "google-subject",
		Claims: map[string]interface{}{
			"email":          "buyer@example.com",
			"email_verified": false,
		},
	}
	if _, err := googleUserFromPayload(payload); err == nil {
		t.Fatal("unverified Google email was accepted")
	}
}

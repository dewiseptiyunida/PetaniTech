package controllers

import (
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestAuthenticatedUserIDUsesContextNotRequestParameter(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = httptest.NewRequest("GET", "/?user_id=attacker", nil)
	c.Set("user_id", "authenticated-user")

	userID, ok := authenticatedUserID(c)
	if !ok || userID != "authenticated-user" {
		t.Fatalf("authenticatedUserID() = (%q, %t), want authenticated identity", userID, ok)
	}
}

func TestAuthenticatedUserIDRejectsMissingContext(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = httptest.NewRequest("GET", "/?user_id=attacker", nil)

	if userID, ok := authenticatedUserID(c); ok || userID != "" {
		t.Fatalf("authenticatedUserID() = (%q, %t), want empty unauthenticated identity", userID, ok)
	}
}

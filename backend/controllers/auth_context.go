package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
)

func authenticatedUserID(c *gin.Context) (string, bool) {
	value, exists := c.Get("user_id")
	if !exists {
		return "", false
	}
	userID, ok := value.(string)
	userID = strings.TrimSpace(userID)
	return userID, ok && userID != ""
}

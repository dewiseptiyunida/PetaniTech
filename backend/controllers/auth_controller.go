package controllers

import (
	"errors"
	"net/http"
	"strings"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type RegisterInput struct {
	FirstName string `json:"first_name" binding:"required"`
	LastName  string `json:"last_name"`
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=12,max=72"`
	Phone     string `json:"phone"`
}

type LoginInput struct {
	Email         string `json:"email" binding:"required,email"`
	Password      string `json:"password" binding:"required"`
	CaptchaID     string `json:"captcha_id"`
	CaptchaAnswer string `json:"captcha_answer"`
}

func Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var existingUser models.User
	if err := config.DB.Where("email = ?", input.Email).First(&existingUser).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email already in use"})
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
		return
	}

	user := models.User{
		FirstName:    input.FirstName,
		LastName:     input.LastName,
		Email:        input.Email,
		PasswordHash: string(hashedPassword),
		Role:         "user",
		Status:       "active",
		Phone:        input.Phone,
	}

	if err := config.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
		return
	}

	user.PasswordHash = ""

	c.JSON(http.StatusCreated, gin.H{
		"message": "User registered successfully",
		"data":    user,
	})
}

var (
	errInvalidCredentials = errors.New("invalid credentials")
	errUserSuspended      = errors.New("user suspended")
)

func authenticateUser(email, password string) (models.User, error) {
	var user models.User
	if err := config.DB.Where("LOWER(email) = ?", strings.ToLower(strings.TrimSpace(email))).First(&user).Error; err != nil {
		return user, errInvalidCredentials
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return user, errInvalidCredentials
	}

	if strings.ToLower(strings.TrimSpace(user.Status)) == "suspended" {
		return user, errUserSuspended
	}

	return user, nil
}

func Login(c *gin.Context) {
	var input LoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if !requireCaptcha(c, input.CaptchaID, input.CaptchaAnswer) {
		return
	}
	user, err := authenticateUser(input.Email, input.Password)
	if err != nil {
		if errors.Is(err, errUserSuspended) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akun Anda sedang ditangguhkan"})
			return
		}
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}

	token, err := utils.GenerateToken(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	user.PasswordHash = ""
	user.Token = token

	c.JSON(http.StatusOK, user)
}

func AdminLogin(c *gin.Context) {
	var input LoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := authenticateUser(input.Email, input.Password)
	if err != nil {
		if errors.Is(err, errUserSuspended) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akun Administrator sedang ditangguhkan"})
			return
		}
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Email atau kata sandi salah"})
		return
	}

	if strings.ToLower(strings.TrimSpace(user.Role)) != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
		return
	}

	token, err := utils.GenerateToken(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	user.PasswordHash = ""
	user.Token = token

	c.JSON(http.StatusOK, user)
}

func GetAdminMe(c *gin.Context) {
	if adminVal, exists := c.Get("admin_user"); exists {
		if adminUser, ok := adminVal.(models.User); ok {
			adminUser.PasswordHash = ""
			c.JSON(http.StatusOK, gin.H{"data": adminUser})
			return
		}
	}
	c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
}

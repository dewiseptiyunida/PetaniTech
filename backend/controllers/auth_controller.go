package controllers

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"strings"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/api/idtoken"
)

type RegisterInput struct {
	FirstName string `json:"first_name" binding:"required"`
	LastName  string `json:"last_name"`
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=8,max=72"`
	Phone     string `json:"phone"`
}

type LoginInput struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if pwdErr := utils.ValidatePasswordStrength(input.Password); pwdErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": pwdErr})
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
	if pwdErr := utils.ValidatePasswordStrength(input.Password); pwdErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": pwdErr})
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

type GoogleLoginInput struct {
	IDToken string `json:"id_token" binding:"required"`
}

var (
	errGoogleClientIDMissing = errors.New("GOOGLE_CLIENT_ID is not configured")
	errGoogleEmailAmbiguous  = errors.New("multiple accounts match Google email")
	errGoogleUserSuspended   = errors.New("user suspended")
)

func validateGoogleIDToken(ctx context.Context, token string) (*idtoken.Payload, error) {
	clientID := strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID"))
	if clientID == "" {
		return nil, errGoogleClientIDMissing
	}
	if strings.TrimSpace(token) == "" {
		return nil, errors.New("Google ID token is empty")
	}
	return idtoken.Validate(ctx, token, clientID)
}

func googleUserFromPayload(payload *idtoken.Payload) (models.User, error) {
	if payload == nil || payload.Subject == "" {
		return models.User{}, errors.New("Google identity is missing")
	}

	email, _ := payload.Claims["email"].(string)
	emailVerified, _ := payload.Claims["email_verified"].(bool)
	email = strings.ToLower(strings.TrimSpace(email))
	if email == "" || !emailVerified {
		return models.User{}, errors.New("Google email is missing or unverified")
	}

	firstName, _ := payload.Claims["given_name"].(string)
	lastName, _ := payload.Claims["family_name"].(string)
	fullName, _ := payload.Claims["name"].(string)
	if strings.TrimSpace(firstName) == "" {
		parts := strings.Fields(fullName)
		if len(parts) > 0 {
			firstName = parts[0]
			if len(parts) > 1 && strings.TrimSpace(lastName) == "" {
				lastName = strings.Join(parts[1:], " ")
			}
		}
	}
	if strings.TrimSpace(firstName) == "" {
		firstName = strings.SplitN(email, "@", 2)[0]
	}

	avatar, _ := payload.Claims["picture"].(string)
	return models.User{
		FirstName: strings.TrimSpace(firstName),
		LastName:  strings.TrimSpace(lastName),
		Email:     email,
		Avatar:    avatar,
		Role:      "user",
		Status:    "active",
	}, nil
}

func findOrCreateGoogleUser(candidate models.User) (models.User, error) {
	user, found, err := lookupGoogleUser(candidate.Email)
	if err != nil {
		return models.User{}, err
	}
	if found {
		if strings.EqualFold(strings.TrimSpace(user.Status), "suspended") {
			return models.User{}, errGoogleUserSuspended
		}
		return user, nil
	}

	if err := config.DB.Create(&candidate).Error; err != nil {
		// A concurrent Google login can create this email after the initial lookup.
		user, found, lookupErr := lookupGoogleUser(candidate.Email)
		if lookupErr != nil {
			return models.User{}, lookupErr
		}
		if found {
			if strings.EqualFold(strings.TrimSpace(user.Status), "suspended") {
				return models.User{}, errGoogleUserSuspended
			}
			return user, nil
		}
		return models.User{}, err
	}
	return candidate, nil
}

func lookupGoogleUser(email string) (models.User, bool, error) {
	var users []models.User
	result := config.DB.Where("LOWER(email) = ?", email).Limit(2).Find(&users)
	if result.Error != nil {
		return models.User{}, false, result.Error
	}
	if len(users) > 1 {
		return models.User{}, false, errGoogleEmailAmbiguous
	}
	if len(users) == 0 {
		return models.User{}, false, nil
	}
	return users[0], true, nil
}

func GoogleLogin(c *gin.Context) {
	var input GoogleLoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A Google ID token is required"})
		return
	}

	payload, err := validateGoogleIDToken(c.Request.Context(), input.IDToken)
	if errors.Is(err, errGoogleClientIDMissing) {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Google Sign-In is not configured"})
		return
	}
	if err != nil {
		log.Printf("Google ID token verification failed: %v", err)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Google ID token is invalid or could not be verified"})
		return
	}

	candidate, err := googleUserFromPayload(payload)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Google account must have a verified email"})
		return
	}
	user, err := findOrCreateGoogleUser(candidate)
	if errors.Is(err, errGoogleUserSuspended) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Akun Anda sedang ditangguhkan"})
		return
	}
	if errors.Is(err, errGoogleEmailAmbiguous) {
		c.JSON(http.StatusConflict, gin.H{"error": "Email Google cocok dengan lebih dari satu akun"})
		return
	}
	if err != nil {
		log.Printf("Google user lookup or creation failed: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to authenticate Google account"})
		return
	}

	token, err := utils.GenerateToken(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	user.PasswordHash = ""
	c.JSON(http.StatusOK, gin.H{
		"message": "Google authentication successful",
		"data": gin.H{
			"access_token":  token,
			"refresh_token": token,
			"expires":       72 * 60 * 60,
		},
		"user": user,
	})
}

func AdminLogin(c *gin.Context) {
	var input struct {
		LoginInput
		RecaptchaToken string `json:"recaptcha_token"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if pwdErr := utils.ValidatePasswordStrength(input.Password); pwdErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": pwdErr})
		return
	}

	if !requireAdminCaptcha(c, input.RecaptchaToken) {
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

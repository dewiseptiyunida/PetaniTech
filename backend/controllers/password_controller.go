package controllers

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"fmt"
	"log"
	"math/big"
	"net/http"
	"net/mail"
	"net/smtp"
	"os"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

const otpExpiryDuration = 10 * time.Minute

type smtpConfig struct {
	host       string
	port       string
	user       string
	pass       string
	fromHeader string
}

func generateSixDigitOTP() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

func generateResetToken() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

func isSixDigitCode(code string) bool {
	if len(code) != 6 {
		return false
	}
	for i := 0; i < len(code); i++ {
		if code[i] < '0' || code[i] > '9' {
			return false
		}
	}
	return true
}

func firstNonEmptyString(values ...string) string {
	for _, value := range values {
		if trimmed := strings.TrimSpace(value); trimmed != "" {
			return trimmed
		}
	}
	return ""
}

func firstNonEmptyEnv(keys ...string) string {
	for _, key := range keys {
		if val := strings.TrimSpace(os.Getenv(key)); val != "" {
			return val
		}
	}
	return ""
}

func loadSMTPConfig() smtpConfig {
	host := firstNonEmptyEnv("MAIL_HOST", "SMTP_HOST")
	port := firstNonEmptyEnv("MAIL_PORT", "SMTP_PORT")
	if port == "" {
		port = "587"
	}
	user := firstNonEmptyEnv("MAIL_USERNAME", "SMTP_USER")
	pass := normalizeSMTPPass(host, firstNonEmptyEnv("MAIL_PASSWORD", "SMTP_PASS"))
	fromAddress := firstNonEmptyEnv("MAIL_FROM_ADDRESS", "SMTP_FROM")
	fromName := firstNonEmptyEnv("MAIL_FROM_NAME")
	if fromName == "" {
		fromName = "PetaniTech"
	}

	var fromHeader string
	if fromAddress != "" {
		if strings.Contains(fromAddress, "<") && strings.Contains(fromAddress, ">") {
			fromHeader = fromAddress
		} else {
			fromHeader = fmt.Sprintf("%s <%s>", fromName, fromAddress)
		}
	} else if user != "" {
		fromHeader = fmt.Sprintf("%s <%s>", fromName, user)
	}

	return smtpConfig{
		host:       host,
		port:       port,
		user:       user,
		pass:       pass,
		fromHeader: fromHeader,
	}
}

func hashResetCode(email, code string) string {
	sum := sha256.Sum256([]byte(strings.ToLower(strings.TrimSpace(email)) + ":" + strings.TrimSpace(code)))
	return hex.EncodeToString(sum[:])
}

func normalizeSMTPPass(host, pass string) string {
	trimmed := strings.TrimSpace(pass)
	if strings.EqualFold(strings.TrimSpace(host), "smtp.gmail.com") {
		return strings.ReplaceAll(trimmed, " ", "")
	}
	return trimmed
}

func isPlaceholderSMTP(user, pass string) bool {
	u := strings.ToLower(strings.TrimSpace(user))
	p := strings.ToLower(strings.TrimSpace(pass))
	if u == "" || p == "" {
		return true
	}
	userPlaceholders := []string{"emailpengirim@", "your-email@", "@example.com"}
	for _, marker := range userPlaceholders {
		if strings.Contains(u, marker) {
			return true
		}
	}
	passPlaceholders := []string{"16_digit_app_password", "app_password", "your_password", "changeme"}
	for _, marker := range passPlaceholders {
		if strings.Contains(p, marker) {
			return true
		}
	}
	return false
}

func classifySMTPError(err error) string {
	if err == nil {
		return ""
	}
	msg := err.Error()
	lower := strings.ToLower(msg)
	if strings.Contains(msg, "535") || strings.Contains(lower, "username and password not accepted") || strings.Contains(lower, "invalid credentials") {
		return "Login Gmail ditolak (535): pastikan MAIL_USERNAME benar dan MAIL_PASSWORD menggunakan 16 huruf App Password Google (bukan kata sandi login Gmail biasa)."
	}
	if strings.Contains(lower, "dial tcp") || strings.Contains(lower, "connection refused") || strings.Contains(lower, "i/o timeout") {
		return "Tidak dapat terhubung ke server SMTP Gmail. Periksa koneksi internet atau MAIL_PORT (587 / 465)."
	}
	if strings.Contains(msg, "555") || strings.Contains(msg, "553") {
		return "Format pengirim MAIL_FROM_ADDRESS tidak diterima server email."
	}
	return "Gagal mengirim email verifikasi. Periksa konfigurasi SMTP server di .env."
}

func resolveEnvelopeFrom(fromHeader, fallbackUser string) string {
	if addr, err := mail.ParseAddress(strings.TrimSpace(fromHeader)); err == nil && addr.Address != "" {
		return addr.Address
	}
	if addr, err := mail.ParseAddress(strings.TrimSpace(fallbackUser)); err == nil && addr.Address != "" {
		return addr.Address
	}
	return strings.TrimSpace(fallbackUser)
}

func sendImplicitTLSMail(addr, host string, auth smtp.Auth, from string, to []string, msg []byte) error {
	conn, err := tls.Dial("tcp", addr, &tls.Config{
		ServerName: host,
		MinVersion: tls.VersionTLS12,
	})
	if err != nil {
		return err
	}
	defer conn.Close()

	client, err := smtp.NewClient(conn, host)
	if err != nil {
		return err
	}
	defer client.Close()

	if err := client.Auth(auth); err != nil {
		return err
	}
	if err := client.Mail(from); err != nil {
		return err
	}
	for _, recipient := range to {
		if err := client.Rcpt(recipient); err != nil {
			return err
		}
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := writer.Write(msg); err != nil {
		_ = writer.Close()
		return err
	}
	if err := writer.Close(); err != nil {
		return err
	}
	return client.Quit()
}

func sendResetOTPEmail(toEmail, code string) (bool, error) {
	cfg := loadSMTPConfig()
	if cfg.host == "" || cfg.user == "" || cfg.pass == "" || isPlaceholderSMTP(cfg.user, cfg.pass) {
		return false, nil
	}

	fromHeader := cfg.fromHeader
	envelopeFrom := resolveEnvelopeFrom(fromHeader, cfg.user)
	if strings.EqualFold(cfg.host, "smtp.gmail.com") && cfg.user != "" {
		envelopeFrom = cfg.user
		if strings.Contains(strings.ToLower(fromHeader), "emailpengirim@") || strings.Contains(strings.ToLower(fromHeader), "your-email@") {
			fromHeader = fmt.Sprintf("PetaniTech <%s>", envelopeFrom)
		}
	}
	addr := fmt.Sprintf("%s:%s", cfg.host, cfg.port)
	auth := smtp.PlainAuth("", cfg.user, cfg.pass, cfg.host)
	subject := "Kode OTP Reset Kata Sandi PetaniTech"
	body := fmt.Sprintf(
		"Halo,\r\n\r\nKode verifikasi reset kata sandi akun PetaniTech Anda adalah: %s\r\n\r\nKode ini berlaku selama 10 menit. Abaikan email ini jika Anda tidak meminta reset kata sandi.\r\n\r\nSalam,\r\nTim PetaniTech",
		code,
	)
	msg := []byte(
		"From: " + fromHeader + "\r\n" +
			"To: " + toEmail + "\r\n" +
			"Subject: " + subject + "\r\n" +
			"MIME-Version: 1.0\r\n" +
			"Content-Type: text/plain; charset=UTF-8\r\n\r\n" +
			body,
	)

	var sendErr error
	if cfg.port == "465" {
		sendErr = sendImplicitTLSMail(addr, cfg.host, auth, envelopeFrom, []string{toEmail}, msg)
	} else {
		sendErr = smtp.SendMail(addr, auth, envelopeFrom, []string{toEmail}, msg)
	}
	if sendErr != nil {
		return false, sendErr
	}
	return true, nil
}

// RequestForgotPassword handles Stage 1: POST /api/v1/auth/password/request and /api/v1/auth/forgot-password
func RequestForgotPassword(c *gin.Context) {
	var input struct {
		Email string `json:"email" binding:"required,email"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format email tidak valid"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	var user models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Email tidak terdaftar di sistem"})
		return
	}

	code, err := generateSixDigitOTP()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat kode verifikasi"})
		return
	}

	// Invalidate previous unused tokens for this email
	config.DB.Model(&models.PasswordResetToken{}).
		Where("LOWER(email) = ? AND used = ?", email, false).
		Update("used", true)

	now := time.Now()
	tokenRecord := models.PasswordResetToken{
		ID:        fmt.Sprintf("RST-%d", now.UnixNano()),
		Email:     email,
		CodeHash:  hashResetCode(email, code),
		ExpiresAt: now.Add(otpExpiryDuration),
		Used:      false,
		CreatedAt: now,
	}
	if err := config.DB.Create(&tokenRecord).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan kode OTP reset kata sandi"})
		return
	}

	sent, mailErr := sendResetOTPEmail(email, code)
	if mailErr != nil {
		config.DB.Model(&tokenRecord).Update("used", true)
		log.Printf("[FORGOT PASSWORD] SMTP error for %s: %v", email, mailErr)
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": classifySMTPError(mailErr)})
		return
	}
	if !sent {
		config.DB.Model(&tokenRecord).Update("used", true)
		log.Printf("[FORGOT PASSWORD] SMTP not configured in .env for %s", email)
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"error":         "SMTP email belum dikonfigurasi di server (.env).",
			"email_sent":    false,
			"requires_smtp": true,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":            "Kode OTP 6 digit telah dikirim ke email Anda.",
		"email_sent":         true,
		"expires_in_seconds": int(otpExpiryDuration.Seconds()),
	})
}

// VerifyResetOTP handles Stage 2: POST /api/v1/auth/password/verify-otp and /api/v1/auth/verify-otp
func VerifyResetOTP(c *gin.Context) {
	var input struct {
		Email string `json:"email" binding:"required,email"`
		Code  string `json:"code"`
		OTP   string `json:"otp"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format email tidak valid"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	code := firstNonEmptyString(input.Code, input.OTP)
	if !isSixDigitCode(code) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":      "Kode OTP harus berupa 6 digit angka",
			"error_code": "otp_invalid",
		})
		return
	}

	var tokenRecord models.PasswordResetToken
	err := config.DB.
		Where("LOWER(email) = ? AND used = ?", email, false).
		Order("created_at DESC").
		First(&tokenRecord).Error
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":      "Kode OTP tidak ditemukan atau sudah kedaluwarsa",
			"error_code": "otp_expired",
		})
		return
	}

	now := time.Now()
	if !tokenRecord.ExpiresAt.After(now) {
		config.DB.Model(&tokenRecord).Update("used", true)
		c.JSON(http.StatusBadRequest, gin.H{
			"error":      "Kode OTP sudah kedaluwarsa",
			"error_code": "otp_expired",
		})
		return
	}

	if tokenRecord.CodeHash != hashResetCode(email, code) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":      "Kode OTP salah",
			"error_code": "otp_invalid",
		})
		return
	}

	resetToken, err := generateResetToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat sesi reset kata sandi"})
		return
	}

	if err := config.DB.Model(&tokenRecord).Updates(map[string]interface{}{
		"reset_token_hash": hashResetCode(email, resetToken),
		"verified_at":      &now,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memverifikasi kode OTP"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":     "Kode OTP berhasil diverifikasi.",
		"valid":       true,
		"email":       email,
		"reset_token": resetToken,
	})
}

// ResetPassword handles Stage 3: POST /api/v1/auth/password/reset and /api/v1/auth/reset-password
func ResetPassword(c *gin.Context) {
	var input struct {
		Email           string `json:"email" binding:"required,email"`
		Code            string `json:"code"`
		OTP             string `json:"otp"`
		ResetToken      string `json:"reset_token"`
		NewPassword     string `json:"new_password" binding:"required,min=6,max=72"`
		ConfirmPassword string `json:"confirm_password"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email dan kata sandi baru (minimal 6 karakter) wajib diisi"})
		return
	}

	if input.ConfirmPassword != "" && input.ConfirmPassword != input.NewPassword {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Konfirmasi kata sandi tidak cocok"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	code := firstNonEmptyString(input.Code, input.OTP)
	resetToken := strings.TrimSpace(input.ResetToken)
	if code == "" && resetToken == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode OTP atau token verifikasi wajib disertakan"})
		return
	}

	var tokenRecord models.PasswordResetToken
	err := config.DB.
		Where("LOWER(email) = ? AND used = ?", email, false).
		Order("created_at DESC").
		First(&tokenRecord).Error
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode OTP tidak ditemukan atau sudah kedaluwarsa"})
		return
	}

	if !tokenRecord.ExpiresAt.After(time.Now()) {
		config.DB.Model(&tokenRecord).Update("used", true)
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode OTP sudah kedaluwarsa"})
		return
	}

	if code != "" && tokenRecord.CodeHash != hashResetCode(email, code) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode OTP salah"})
		return
	}

	if resetToken != "" && (tokenRecord.ResetTokenHash == "" || tokenRecord.ResetTokenHash != hashResetCode(email, resetToken)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Token verifikasi OTP tidak valid"})
		return
	}

	var user models.User
	if err := config.DB.Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Akun tidak ditemukan"})
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(input.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses kata sandi baru"})
		return
	}

	if err := config.DB.Model(&user).Update("password_hash", string(hashed)).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui kata sandi"})
		return
	}

	config.DB.Model(&models.PasswordResetToken{}).
		Where("LOWER(email) = ? AND used = ?", email, false).
		Updates(map[string]interface{}{
			"used":             true,
			"reset_token_hash": "",
		})

	c.JSON(http.StatusOK, gin.H{"message": "Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru."})
}

// ChangePassword handles POST /api/v1/auth/password/change for authenticated users (e.g. from Profile).
func ChangePassword(c *gin.Context) {
	userIDVal, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	userID := fmt.Sprintf("%v", userIDVal)

	var input struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password" binding:"required,min=6,max=72"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kata sandi baru minimal 6 karakter"})
		return
	}

	var user models.User
	if err := config.DB.Where("id = ?", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	if strings.TrimSpace(user.PasswordHash) != "" {
		if strings.TrimSpace(input.CurrentPassword) == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Kata sandi saat ini wajib diisi"})
			return
		}
		if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(input.CurrentPassword)); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Kata sandi saat ini salah"})
			return
		}
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(input.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses kata sandi baru"})
		return
	}

	if err := config.DB.Model(&user).Update("password_hash", string(hashed)).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui kata sandi"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Kata sandi berhasil diubah"})
}

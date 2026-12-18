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
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func generateSixDigitOTP() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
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
		return "Login Gmail ditolak (535): pastikan SMTP_USER benar dan SMTP_PASS menggunakan 16 huruf App Password Google (bukan kata sandi login Gmail biasa)."
	}
	if strings.Contains(lower, "dial tcp") || strings.Contains(lower, "connection refused") || strings.Contains(lower, "i/o timeout") {
		return "Tidak dapat terhubung ke server SMTP Gmail. Periksa koneksi internet atau port SMTP_PORT (587 / 465)."
	}
	if strings.Contains(msg, "555") || strings.Contains(msg, "553") {
		return "Format pengirim SMTP_FROM tidak diterima server email."
	}
	return "Gagal mengirim email verifikasi. Periksa konfigurasi SMTP server."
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

func firstNonEmptyEnv(keys ...string) string {
	for _, k := range keys {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func resolveSMTPConfig() (host, port, user, pass, fromHeader string) {
	host = firstNonEmptyEnv("SMTP_HOST", "MAIL_HOST")
	port = firstNonEmptyEnv("SMTP_PORT", "MAIL_PORT")
	if port == "" {
		port = "587"
	}

	smtpUser := strings.TrimSpace(os.Getenv("SMTP_USER"))
	smtpPass := normalizeSMTPPass(host, os.Getenv("SMTP_PASS"))
	mailUser := strings.TrimSpace(os.Getenv("MAIL_USERNAME"))
	mailPass := normalizeSMTPPass(host, os.Getenv("MAIL_PASSWORD"))

	if smtpUser != "" && smtpPass != "" && !isPlaceholderSMTP(smtpUser, smtpPass) {
		user = smtpUser
		pass = smtpPass
	} else if mailUser != "" && mailPass != "" && !isPlaceholderSMTP(mailUser, mailPass) {
		user = mailUser
		pass = mailPass
	} else {
		user = firstNonEmptyEnv("SMTP_USER", "MAIL_USERNAME")
		pass = normalizeSMTPPass(host, firstNonEmptyEnv("SMTP_PASS", "MAIL_PASSWORD"))
	}

	fromHeader = strings.TrimSpace(os.Getenv("SMTP_FROM"))
	if fromHeader == "" || strings.Contains(strings.ToLower(fromHeader), "emailpengirim@") || strings.Contains(strings.ToLower(fromHeader), "your-email@") {
		mailFromAddr := strings.TrimSpace(os.Getenv("MAIL_FROM_ADDRESS"))
		mailFromName := strings.TrimSpace(os.Getenv("MAIL_FROM_NAME"))
		if mailFromName == "" {
			mailFromName = "PetaniTech"
		}
		if mailFromAddr != "" {
			fromHeader = fmt.Sprintf("%s <%s>", mailFromName, mailFromAddr)
		} else if fromHeader == "" && user != "" {
			fromHeader = fmt.Sprintf("%s <%s>", mailFromName, user)
		}
	}
	return host, port, user, pass, fromHeader
}

func sendResetOTPEmail(toEmail, code string) (bool, error) {
	host, port, user, pass, fromHeader := resolveSMTPConfig()

	if host == "" || user == "" || pass == "" || isPlaceholderSMTP(user, pass) {
		return false, nil
	}

	envelopeFrom := resolveEnvelopeFrom(fromHeader, user)
	if strings.EqualFold(host, "smtp.gmail.com") && strings.TrimSpace(user) != "" {
		envelopeFrom = strings.TrimSpace(user)
		if strings.Contains(strings.ToLower(fromHeader), "emailpengirim@") || strings.Contains(strings.ToLower(fromHeader), "your-email@") {
			fromHeader = fmt.Sprintf("PetaniTech <%s>", envelopeFrom)
		}
	}
	addr := fmt.Sprintf("%s:%s", host, port)
	auth := smtp.PlainAuth("", user, pass, host)
	subject := "Kode Reset Kata Sandi PetaniTech"
	body := fmt.Sprintf(
		"Halo,\r\n\r\nKode verifikasi reset kata sandi akun PetaniTech Anda adalah: %s\r\n\r\nKode ini berlaku selama 15 menit. Abaikan email ini jika Anda tidak meminta reset kata sandi.\r\n\r\nSalam,\r\nTim PetaniTech",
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
	if port == "465" {
		sendErr = sendImplicitTLSMail(addr, host, auth, envelopeFrom, []string{toEmail}, msg)
	} else {
		sendErr = smtp.SendMail(addr, auth, envelopeFrom, []string{toEmail}, msg)
	}
	if sendErr != nil {
		return false, sendErr
	}
	return true, nil
}

// RequestForgotPassword handles POST /api/v1/auth/password/request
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
		// Prevent email enumeration while returning consistent UX
		c.JSON(http.StatusOK, gin.H{
			"message":    "Jika email terdaftar, kode verifikasi reset kata sandi telah dikirim.",
			"email_sent": true,
		})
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
		ExpiresAt: now.Add(15 * time.Minute),
		Used:      false,
		CreatedAt: now,
	}
	if err := config.DB.Create(&tokenRecord).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan permintaan reset kata sandi"})
		return
	}

	sent, mailErr := sendResetOTPEmail(email, code)
	if mailErr != nil {
		log.Printf("[FORGOT PASSWORD] SMTP error for %s: %v", email, mailErr)
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": classifySMTPError(mailErr)})
		return
	}
	if !sent {
		log.Printf("[FORGOT PASSWORD] SMTP not configured; generated 6-digit OTP for %s: %s (expires 15m)", email, code)
		c.JSON(http.StatusOK, gin.H{
			"message":       "Kode verifikasi 6 digit telah dibuat (SMTP email belum dikonfigurasi di server, cek log server untuk kode OTP).",
			"email_sent":    false,
			"requires_smtp": true,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "Kode verifikasi 6 digit telah dikirim ke email Anda.",
		"email_sent": true,
	})
}

// ResetPassword handles POST /api/v1/auth/password/reset
func ResetPassword(c *gin.Context) {
	var input struct {
		Email       string `json:"email" binding:"required,email"`
		Code        string `json:"code" binding:"required"`
		NewPassword string `json:"new_password" binding:"required,min=8,max=72"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email, kode verifikasi, dan kata sandi baru (min. 8 karakter, angka & simbol) wajib diisi"})
		return
	}
	if pwdErr := utils.ValidatePasswordStrength(input.NewPassword); pwdErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": pwdErr})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	code := strings.TrimSpace(input.Code)

	var tokenRecord models.PasswordResetToken
	err := config.DB.
		Where("LOWER(email) = ? AND used = ? AND expires_at > ?", email, false, time.Now()).
		Order("created_at DESC").
		First(&tokenRecord).Error
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode verifikasi tidak ditemukan atau sudah kedaluwarsa"})
		return
	}

	if tokenRecord.CodeHash != hashResetCode(email, code) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode verifikasi tidak cocok"})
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
	config.DB.Model(&tokenRecord).Update("used", true)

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
		NewPassword     string `json:"new_password" binding:"required,min=8,max=72"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kata sandi baru minimal 8 karakter, mengandung angka dan simbol"})
		return
	}
	if pwdErr := utils.ValidatePasswordStrength(input.NewPassword); pwdErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": pwdErr})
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

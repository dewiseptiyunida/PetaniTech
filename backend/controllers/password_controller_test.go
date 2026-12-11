package controllers

import (
	"errors"
	"testing"
)

func TestNormalizeSMTPPassStripsSpacesForGmail(t *testing.T) {
	got := normalizeSMTPPass("smtp.gmail.com", "  abcd efgh ijkl mnop  ")
	if got != "abcdefghijklmnop" {
		t.Fatalf("normalizeSMTPPass(gmail) = %q, want %q", got, "abcdefghijklmnop")
	}

	other := normalizeSMTPPass("smtp.mailtrap.io", "  abc def  ")
	if other != "abc def" {
		t.Fatalf("normalizeSMTPPass(non-gmail) = %q, want %q", other, "abc def")
	}
}

func TestResolveEnvelopeFromExtractsBareAddress(t *testing.T) {
	got := resolveEnvelopeFrom("PetaniTech <noreply@gmail.com>", "fallback@gmail.com")
	if got != "noreply@gmail.com" {
		t.Fatalf("resolveEnvelopeFrom = %q, want %q", got, "noreply@gmail.com")
	}

	fallback := resolveEnvelopeFrom("invalid-from", "owner@gmail.com")
	if fallback != "owner@gmail.com" {
		t.Fatalf("resolveEnvelopeFrom fallback = %q, want %q", fallback, "owner@gmail.com")
	}
}

func TestSendResetOTPEmailReturnsFalseWhenUnconfiguredOrPlaceholder(t *testing.T) {
	for _, key := range []string{"MAIL_HOST", "MAIL_PORT", "MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM_ADDRESS", "MAIL_FROM_NAME", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"} {
		t.Setenv(key, "")
	}

	sent, err := sendResetOTPEmail("user@example.com", "123456")
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if sent {
		t.Fatalf("expected sent=false when SMTP env vars are empty")
	}

	t.Setenv("SMTP_HOST", "smtp.gmail.com")
	t.Setenv("SMTP_USER", "emailpengirim@gmail.com")
	t.Setenv("SMTP_PASS", "16_digit_app_password_google")
	sentPlaceholder, errPlaceholder := sendResetOTPEmail("user@example.com", "123456")
	if errPlaceholder != nil {
		t.Fatalf("unexpected err for placeholder: %v", errPlaceholder)
	}
	if sentPlaceholder {
		t.Fatalf("expected sent=false when placeholder SMTP values are used")
	}
}

func TestLoadSMTPConfigReadsMailEnvVars(t *testing.T) {
	t.Setenv("MAIL_HOST", "smtp.gmail.com")
	t.Setenv("MAIL_PORT", "587")
	t.Setenv("MAIL_USERNAME", "petanitech@gmail.com")
	t.Setenv("MAIL_PASSWORD", "abcd efgh ijkl mnop")
	t.Setenv("MAIL_FROM_ADDRESS", "petanitech@gmail.com")
	t.Setenv("MAIL_FROM_NAME", "PetaniTech")

	cfg := loadSMTPConfig()
	if cfg.host != "smtp.gmail.com" || cfg.port != "587" || cfg.user != "petanitech@gmail.com" {
		t.Fatalf("unexpected SMTP host/port/user: %+v", cfg)
	}
	if cfg.pass != "abcdefghijklmnop" {
		t.Fatalf("expected stripped gmail password, got %q", cfg.pass)
	}
	if cfg.fromHeader != "PetaniTech <petanitech@gmail.com>" {
		t.Fatalf("unexpected fromHeader: %q", cfg.fromHeader)
	}
}

func TestIsSixDigitCode(t *testing.T) {
	if !isSixDigitCode("012345") {
		t.Fatal("expected 012345 to be valid 6-digit code")
	}
	for _, invalid := range []string{"", "12345", "1234567", "12a456"} {
		if isSixDigitCode(invalid) {
			t.Fatalf("expected %q to be invalid 6-digit code", invalid)
		}
	}
}

func TestClassifySMTPErrorGivesActionableHints(t *testing.T) {
	authErr := classifySMTPError(errors.New("535 5.7.8 Username and Password not accepted"))
	if authErr == "Gagal mengirim email verifikasi. Periksa konfigurasi SMTP server di .env." {
		t.Fatalf("expected specific 535 hint, got generic %q", authErr)
	}
}

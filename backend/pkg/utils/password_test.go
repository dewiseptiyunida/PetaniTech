package utils

import "testing"

func TestValidatePasswordStrength(t *testing.T) {
	cases := []struct {
		pass string
		ok   bool
	}{
		{"Abc1!@", false},      // < 8 chars
		{"abcdefgh", false},    // no digit, no symbol
		{"abcdef12", false},    // no symbol
		{"abcdef!@", false},    // no digit
		{"Petani1!", true},     // valid 8 chars + digit + symbol
		{"Tani@2026#", true},   // valid
	}

	for _, tc := range cases {
		msg := ValidatePasswordStrength(tc.pass)
		if tc.ok && msg != "" {
			t.Errorf("ValidatePasswordStrength(%q) returned %q, want empty", tc.pass, msg)
		}
		if !tc.ok && msg == "" {
			t.Errorf("ValidatePasswordStrength(%q) returned empty, want error", tc.pass)
		}
	}
}

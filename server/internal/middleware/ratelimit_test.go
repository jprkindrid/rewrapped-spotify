package middleware

import (
	"net/http/httptest"
	"testing"
	"time"
)

func TestRateLimiter(t *testing.T) {
	l := NewRateLimiter(2, time.Minute)
	clock := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	l.now = func() time.Time { return clock }

	for i := range 2 {
		if !l.Allow("a") {
			t.Fatalf("request %d should pass", i+1)
		}
	}
	if l.Allow("a") {
		t.Fatal("third request in the window should be limited")
	}
	if !l.Allow("b") {
		t.Fatal("limits are per key")
	}

	clock = clock.Add(time.Minute)
	if l.Allow("a") {
		t.Fatal("window should still be closed exactly at resetAt")
	}

	clock = clock.Add(time.Nanosecond)
	if !l.Allow("a") {
		t.Fatal("limit should reset after the window")
	}
}

func TestClientIP(t *testing.T) {
	tests := []struct {
		name   string
		header string
		remote string
		want   string
	}{
		{"fly header wins", "203.0.113.7", "10.0.0.1:1234", "203.0.113.7"},
		{"falls back to connection", "", "198.51.100.2:5555", "198.51.100.2"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/", nil)
			r.RemoteAddr = tt.remote
			if tt.header != "" {
				r.Header.Set("Fly-Client-IP", tt.header)
			}
			if got := ClientIP(r); got != tt.want {
				t.Errorf("ClientIP() = %q, want %q", got, tt.want)
			}
		})
	}
}

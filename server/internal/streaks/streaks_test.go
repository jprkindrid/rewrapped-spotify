package streaks

import (
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

func TestGenerateStreaksDataBucketsInLocation(t *testing.T) {
	ny, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatalf("load location: %v", err)
	}

	// 9pm Dec 31 in New York is already 02:00 Jan 1 in UTC.
	play := parser.MinifiedSongData{
		Ts:       time.Date(2026, 1, 1, 2, 0, 0, 0, time.UTC),
		MsPlayed: 1000,
	}

	tests := []struct {
		name string
		loc  *time.Location
		want string
	}{
		{name: "utc", loc: time.UTC, want: "2026-01-01"},
		{name: "new york", loc: ny, want: "2025-12-31"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := GenerateStreaksData(
				[]parser.MinifiedSongData{play},
				time.Time{},
				time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC),
				tt.loc,
			)
			if len(got.Calendar) != 1 || got.Calendar[0].Day != tt.want {
				t.Fatalf("calendar = %+v, want one entry on %s", got.Calendar, tt.want)
			}
		})
	}
}

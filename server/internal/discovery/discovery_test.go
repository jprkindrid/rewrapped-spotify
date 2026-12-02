package discovery

import (
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

func TestGenerateDiscoveryDataIncludesTrackURI(t *testing.T) {
	day := func(d int) time.Time { return time.Date(2024, 1, d, 0, 0, 0, 0, time.UTC) }
	data := []parser.MinifiedSongData{
		{Ts: day(5), ArtistName: "Kindrid", TrackName: "Altair", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:a"},
		{Ts: day(2), ArtistName: "Kindrid", TrackName: "Demise", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:b"},
		{Ts: day(3), ArtistName: "EDEN", TrackName: "love; not wrong", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:c"},
	}

	entries := GenerateDiscoveryData(data, day(1), day(31), "count", 10)

	tests := []struct {
		name      string
		wantFirst string
		wantTrack string
	}{
		{name: "Kindrid", wantFirst: "2024-01-02", wantTrack: "Demise"},
		{name: "EDEN", wantFirst: "2024-01-03", wantTrack: "love; not wrong"},
	}

	byName := make(map[string]DiscoveryEntry, len(entries))
	for _, e := range entries {
		byName[e.Name] = e
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			e, ok := byName[tt.name]
			if !ok {
				t.Fatalf("missing entry for %s", tt.name)
			}
			if e.URI == "" {
				t.Fatalf("expected a track URI for %s", tt.name)
			}
			if e.FirstListen != tt.wantFirst {
				t.Fatalf("expected first listen %s, got %s", tt.wantFirst, e.FirstListen)
			}
			if e.FirstTrack != tt.wantTrack {
				t.Fatalf("expected first track %s, got %s", tt.wantTrack, e.FirstTrack)
			}
		})
	}
}

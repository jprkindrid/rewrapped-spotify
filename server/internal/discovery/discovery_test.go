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

func TestArtistTracks(t *testing.T) {
	at := func(d, h int) time.Time { return time.Date(2024, 1, d, h, 0, 0, 0, time.UTC) }
	data := []parser.MinifiedSongData{
		{Ts: at(9, 0), ArtistName: "Kindrid", TrackName: "Altair", MsPlayed: 1000},
		{Ts: at(2, 0), ArtistName: "Kindrid", TrackName: "Demise", MsPlayed: 1000},
		{Ts: at(3, 0), ArtistName: "Kindrid", TrackName: "Altair", MsPlayed: 500},
		// Same day as Demise but later in it: must sort after it.
		{Ts: at(2, 5), ArtistName: "Kindrid", TrackName: "Aurora", MsPlayed: 1000},
		{Ts: at(1, 0), ArtistName: "kindrid", TrackName: "Other", MsPlayed: 1000},
		{Ts: at(1, 0), ArtistName: "EDEN", TrackName: "love; not wrong", MsPlayed: 1000},
	}

	tests := []struct {
		name       string
		artist     string
		wantTracks []string
		wantFirst  []string
		wantCounts []int
	}{
		{
			name:       "ordered by first play",
			artist:     "Kindrid",
			wantTracks: []string{"Demise", "Aurora", "Altair"},
			wantFirst:  []string{"2024-01-02", "2024-01-02", "2024-01-03"},
			wantCounts: []int{1, 1, 2},
		},
		{name: "unknown artist", artist: "Nobody"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := ArtistTracks(data, tt.artist)
			if len(got) != len(tt.wantTracks) {
				t.Fatalf("expected %d tracks, got %d: %+v", len(tt.wantTracks), len(got), got)
			}
			for i, e := range got {
				if e.TrackName != tt.wantTracks[i] || e.FirstListen != tt.wantFirst[i] || e.Count != tt.wantCounts[i] {
					t.Fatalf("track %d: expected %s/%s/%d, got %s/%s/%d", i,
						tt.wantTracks[i], tt.wantFirst[i], tt.wantCounts[i],
						e.TrackName, e.FirstListen, e.Count)
				}
			}
		})
	}
}

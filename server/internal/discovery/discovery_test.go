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

func TestGenerateDiscoveryDataRangeStats(t *testing.T) {
	at := func(y, m, d int) time.Time { return time.Date(y, time.Month(m), d, 0, 0, 0, 0, time.UTC) }
	data := []parser.MinifiedSongData{
		// Found in 2021, played heavily in 2022: a top 2022 artist whose
		// first listen stays in 2021, and whose 2021 play doesn't count.
		{Ts: at(2021, 6, 1), ArtistName: "Old Favourite", TrackName: "first", MsPlayed: 1000},
		{Ts: at(2022, 3, 1), ArtistName: "Old Favourite", TrackName: "a", MsPlayed: 900000},
		{Ts: at(2022, 3, 2), ArtistName: "Old Favourite", TrackName: "a", MsPlayed: 900000},
		{Ts: at(2022, 3, 3), ArtistName: "Old Favourite", TrackName: "a", MsPlayed: 900000},
		// Many short plays in 2022.
		{Ts: at(2022, 2, 1), ArtistName: "Many Plays", TrackName: "b", MsPlayed: 1000},
		{Ts: at(2022, 2, 2), ArtistName: "Many Plays", TrackName: "b", MsPlayed: 1000},
		{Ts: at(2022, 2, 3), ArtistName: "Many Plays", TrackName: "b", MsPlayed: 1000},
		{Ts: at(2022, 2, 4), ArtistName: "Many Plays", TrackName: "b", MsPlayed: 1000},
		// One long play in 2022; the 2023 play must not count.
		{Ts: at(2022, 5, 1), ArtistName: "Long Play", TrackName: "c", MsPlayed: 500000},
		{Ts: at(2023, 1, 1), ArtistName: "Long Play", TrackName: "c", MsPlayed: 500000},
		// Not played in 2022 at all.
		{Ts: at(2023, 2, 1), ArtistName: "Too New", TrackName: "d", MsPlayed: 1000},
	}
	start := at(2022, 1, 1)
	end := time.Date(2022, 12, 31, 23, 59, 59, 0, time.UTC)

	tests := []struct {
		name   string
		sortBy string
		limit  int
		want   []string // in first-listen order
	}{
		{name: "count", sortBy: "count", limit: 10, want: []string{"Old Favourite", "Many Plays", "Long Play"}},
		{name: "time", sortBy: "time", limit: 10, want: []string{"Old Favourite", "Many Plays", "Long Play"}},
		{name: "count top 2", sortBy: "count", limit: 2, want: []string{"Old Favourite", "Many Plays"}},
		{name: "time top 2", sortBy: "time", limit: 2, want: []string{"Old Favourite", "Long Play"}},
	}

	type stats struct {
		first, firstTrack string
		count, totalMs    int
	}
	wantStats := map[string]stats{
		"Old Favourite": {first: "2021-06-01", firstTrack: "first", count: 3, totalMs: 2700000},
		"Many Plays":    {first: "2022-02-01", firstTrack: "b", count: 4, totalMs: 4000},
		"Long Play":     {first: "2022-05-01", firstTrack: "c", count: 1, totalMs: 500000},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := GenerateDiscoveryData(data, start, end, tt.sortBy, tt.limit)
			names := make([]string, len(got))
			for i, e := range got {
				names[i] = e.Name
				w := wantStats[e.Name]
				g := stats{first: e.FirstListen, firstTrack: e.FirstTrack, count: e.Count, totalMs: e.TotalMs}
				if g != w {
					t.Fatalf("%s: expected %+v, got %+v", e.Name, w, g)
				}
			}
			if len(names) != len(tt.want) {
				t.Fatalf("expected %v, got %v", tt.want, names)
			}
			for i := range names {
				if names[i] != tt.want[i] {
					t.Fatalf("expected %v, got %v", tt.want, names)
				}
			}
		})
	}
}

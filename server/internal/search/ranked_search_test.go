package search

import (
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

func TestSearchRankedArtistContainsAndPrefix(t *testing.T) {
	now := time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC)
	data := []parser.MinifiedSongData{
		{Ts: now, ArtistName: "The Beatles", TrackName: "Hey Jude", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: now, ArtistName: "Beat Connection", TrackName: "Cascades", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
		{Ts: now, ArtistName: "Heartbeats", TrackName: "Dream", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:3"},
	}

	results := SearchRanked(data, RankedSearchOptions{Query: "beat", Entity: EntityArtist, SortBy: "count"})

	if len(results) != 3 {
		t.Fatalf("expected 3 results, got %d", len(results))
	}

	if results[0].Name != "Beat Connection" {
		t.Fatalf("expected prefix match first, got %s", results[0].Name)
	}
}

func TestSearchRankedTrackMatchesTrackNameOnly(t *testing.T) {
	now := time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC)
	data := []parser.MinifiedSongData{
		{Ts: now, ArtistName: "The Searchers", TrackName: "Blue Sky", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: now, ArtistName: "Other Artist", TrackName: "Searchlight", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
	}

	results := SearchRanked(data, RankedSearchOptions{Query: "search", Entity: EntityTrack, SortBy: "count"})

	if len(results) != 1 {
		t.Fatalf("expected 1 track result, got %d", len(results))
	}

	if results[0].TrackName != "Searchlight" {
		t.Fatalf("expected track-name match result, got %s", results[0].TrackName)
	}
}

func TestSearchRankedUsesRangeRanking(t *testing.T) {
	inside := time.Date(2024, 2, 1, 0, 0, 0, 0, time.UTC)
	outside := time.Date(2023, 2, 1, 0, 0, 0, 0, time.UTC)

	data := []parser.MinifiedSongData{
		{Ts: inside, ArtistName: "Alpine", TrackName: "A", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: inside, ArtistName: "Alpine", TrackName: "A", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: outside, ArtistName: "Alpine", TrackName: "A", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: inside, ArtistName: "Alt-J", TrackName: "B", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
	}

	results := SearchRanked(data, RankedSearchOptions{
		Query:  "al",
		Entity: EntityArtist,
		SortBy: "count",
		Start:  time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC),
		End:    time.Date(2024, 12, 31, 23, 59, 59, 0, time.UTC),
	})

	if len(results) != 2 {
		t.Fatalf("expected 2 range results, got %d", len(results))
	}

	if results[0].Name != "Alpine" {
		t.Fatalf("expected Alpine ranked first in range, got %s", results[0].Name)
	}

	if results[0].RangeCount != 2 {
		t.Fatalf("expected Alpine rangeCount 2, got %d", results[0].RangeCount)
	}
}

func TestSearchRankedRangeRankIsFilterScopedNotQueryScoped(t *testing.T) {
	inside := time.Date(2024, 2, 1, 0, 0, 0, 0, time.UTC)

	data := []parser.MinifiedSongData{
		{Ts: inside, ArtistName: "Alpha", TrackName: "T1", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: inside, ArtistName: "Alpha", TrackName: "T2", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
		{Ts: inside, ArtistName: "Beta", TrackName: "T3", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:3"},
		{Ts: inside, ArtistName: "Gamma", TrackName: "T4", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:4"},
	}

	results := SearchRanked(data, RankedSearchOptions{
		Query:  "be",
		Entity: EntityArtist,
		SortBy: "count",
		Start:  time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC),
		End:    time.Date(2024, 12, 31, 23, 59, 59, 0, time.UTC),
	})

	if len(results) != 1 {
		t.Fatalf("expected 1 query result, got %d", len(results))
	}

	if results[0].Name != "Beta" {
		t.Fatalf("expected Beta result, got %s", results[0].Name)
	}

	if results[0].RangeRank != 2 {
		t.Fatalf("expected Beta global range rank 2, got %d", results[0].RangeRank)
	}
}

func TestSearchRankedTrackMatchArtist(t *testing.T) {
	now := time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC)
	data := []parser.MinifiedSongData{
		{Ts: now, ArtistName: "The Searchers", TrackName: "Blue Sky", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: now, ArtistName: "The Searchers", TrackName: "Needles", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
		{Ts: now, ArtistName: "The Searchers", TrackName: "Needles", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
		{Ts: now, ArtistName: "Searchlight Co", TrackName: "Glow", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:3"},
		{Ts: now, ArtistName: "Other Artist", TrackName: "Searchlight", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:4"},
	}

	tests := []struct {
		name  string
		match string
		want  []string
	}{
		// Prefix matches on the artist come first, then by play count.
		{name: "artist", match: MatchArtist, want: []string{"Glow", "Needles", "Blue Sky"}},
		// Unset and unknown values keep the old title-only behavior.
		{name: "default", match: "", want: []string{"Searchlight"}},
		{name: "unknown", match: "lyrics", want: []string{"Searchlight"}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			results := SearchRanked(data, RankedSearchOptions{Query: "search", Entity: EntityTrack, SortBy: "count", Match: tt.match})
			if len(results) != len(tt.want) {
				t.Fatalf("expected %d results, got %d", len(tt.want), len(results))
			}
			for i, w := range tt.want {
				if results[i].TrackName != w {
					t.Fatalf("result %d: expected %s, got %s", i, w, results[i].TrackName)
				}
			}
		})
	}
}

func TestSearchRankedFirstTrack(t *testing.T) {
	day := func(d int) time.Time { return time.Date(2024, 1, d, 0, 0, 0, 0, time.UTC) }
	data := []parser.MinifiedSongData{
		{Ts: day(5), ArtistName: "Kindrid", TrackName: "Altair", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:a"},
		{Ts: day(2), ArtistName: "Kindrid", TrackName: "Demise", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:b"},
	}

	tests := []struct {
		name   string
		entity string
		want   string
	}{
		{name: "artist gets earliest track", entity: EntityArtist, want: "Demise"},
		{name: "track leaves it empty", entity: EntityTrack, want: ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			results := SearchRanked(data, RankedSearchOptions{Query: "i", Entity: tt.entity, SortBy: "count"})
			if len(results) == 0 {
				t.Fatal("expected results")
			}
			for _, r := range results {
				if r.FirstTrack != tt.want {
					t.Fatalf("%s: expected first track %q, got %q", r.Name, tt.want, r.FirstTrack)
				}
			}
		})
	}
}

func TestSearchRankedAlbums(t *testing.T) {
	now := time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC)
	data := []parser.MinifiedSongData{
		{Ts: now, ArtistName: "Queen", TrackName: "a", AlbumName: "Greatest Hits", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:1"},
		{Ts: now, ArtistName: "Queen", TrackName: "b", AlbumName: "Greatest Hits", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:2"},
		{Ts: now, ArtistName: "ABBA", TrackName: "c", AlbumName: "Greatest Hits", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:3"},
		{Ts: now, ArtistName: "Greatest Band", TrackName: "d", AlbumName: "Debut", MsPlayed: 1000, SpotifyTrackURI: "spotify:track:4"},
		{Ts: now, ArtistName: "Some Show", TrackName: "", AlbumName: "", MsPlayed: 1000},
	}

	results := SearchRanked(data, RankedSearchOptions{Query: "greatest", Entity: "albums", SortBy: "count"})

	// One per album and artist; artist names aren't matched.
	if len(results) != 2 {
		t.Fatalf("expected 2 album results, got %+v", results)
	}
	if results[0].ArtistName != "Queen" || results[0].Count != 2 || results[0].AlbumName != "Greatest Hits" {
		t.Errorf("expected Queen's Greatest Hits (2 plays) first, got %+v", results[0])
	}
	if results[0].Entity != EntityAlbum {
		t.Errorf("entity = %q, want album", results[0].Entity)
	}
}

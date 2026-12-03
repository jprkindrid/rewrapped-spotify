package focus

import (
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

func play(ts, artist, track, album string, ms int) parser.MinifiedSongData {
	t, err := time.Parse(time.RFC3339, ts)
	if err != nil {
		panic(err)
	}
	return parser.MinifiedSongData{
		Ts:              t,
		ArtistName:      artist,
		TrackName:       track,
		AlbumName:       album,
		MsPlayed:        ms,
		SpotifyTrackURI: "spotify:track:" + track,
	}
}

var history = []parser.MinifiedSongData{
	play("2023-01-10T10:00:00Z", "A", "a1", "AlbumA", 200_000),
	play("2023-01-10T11:00:00Z", "A", "a2", "AlbumA", 10_000),
	play("2023-01-11T10:00:00Z", "B", "b1", "AlbumB", 200_000),
	play("2023-01-11T12:00:00Z", "B", "b1", "AlbumB", 200_000),
	play("2023-01-11T13:00:00Z", "B", "b1", "AlbumB", 200_000),
	play("2023-04-02T09:00:00Z", "A", "a1", "AlbumA", 200_000),
	play("2024-02-01T09:00:00Z", "A", "a3", "Single", 100_000),
	play("2024-02-01T10:00:00Z", "C", "c1", "AlbumC", 100_000),
}

var (
	allTime = time.Time{}
	future  = time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC)
)

func TestGenerateArtist(t *testing.T) {
	got := Generate(history, Target{Artist: "A"}, allTime, future, constants.SortByCount, time.UTC)

	if got.Kind != "artist" || got.AllTime.Plays != 4 {
		t.Fatalf("allTime = %+v (kind %q), want 4 plays, kind artist", got.AllTime, got.Kind)
	}
	if got.First == nil || got.First.Day != "2023-01-10" || got.First.Track != "a1" {
		t.Errorf("first = %+v, want a1 on 2023-01-10", got.First)
	}
	if got.Last == nil || got.Last.Day != "2024-02-01" || got.Last.Track != "a3" {
		t.Errorf("last = %+v, want a3 on 2024-02-01", got.Last)
	}
	// A has 4 plays, B 3, C 1.
	if got.Range.Rank != 1 || got.Range.Of != 3 {
		t.Errorf("rank = %d of %d, want 1 of 3", got.Range.Rank, got.Range.Of)
	}
	// Jan 2023 through Feb 2024, gaps included.
	if len(got.Months) != 14 {
		t.Errorf("months = %d entries, want 14", len(got.Months))
	}
	if got.Months[0].Period != "2023-1" || got.Months[0].Plays != 2 ||
		got.Months[1].TotalMs != 0 || got.Months[1].Plays != 0 {
		t.Errorf("months start = %+v, want 2023-1 (2 plays) then an empty 2023-2", got.Months[:2])
	}
	if len(got.Albums) != 2 || got.Albums[0].Name != "AlbumA" || got.Albums[0].Plays != 3 {
		t.Errorf("albums = %+v, want AlbumA (3) first of 2", got.Albums)
	}
	if len(got.TopTracks) != 3 || got.TopTracks[0].TrackName != "a1" {
		t.Errorf("topTracks = %+v, want a1 first of 3", got.TopTracks)
	}
}

func TestGenerateYearRanks(t *testing.T) {
	tests := []struct {
		name   string
		sortBy string
		want   []YearRank
	}{
		// 2023: A has 3 plays, B 3; tie broken by name, so A first.
		// 2024: A and C have 1 play each; A first by name again.
		{name: "by count", sortBy: constants.SortByCount, want: []YearRank{
			{Year: 2023, Rank: 1, Plays: 3, TotalMs: 410_000},
			{Year: 2024, Rank: 1, Plays: 1, TotalMs: 100_000},
		}},
		// 2023: B has 600s, A 410s.
		{name: "by time", sortBy: constants.SortByTime, want: []YearRank{
			{Year: 2023, Rank: 2, Plays: 3, TotalMs: 410_000},
			{Year: 2024, Rank: 1, Plays: 1, TotalMs: 100_000},
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := Generate(history, Target{Artist: "A"}, allTime, future, tt.sortBy, time.UTC).YearRanks
			if len(got) != len(tt.want) {
				t.Fatalf("yearRanks = %+v, want %+v", got, tt.want)
			}
			for i := range got {
				if got[i] != tt.want[i] {
					t.Errorf("yearRanks[%d] = %+v, want %+v", i, got[i], tt.want[i])
				}
			}
		})
	}
}

func TestGenerateTrack(t *testing.T) {
	got := Generate(history, Target{Artist: "B", Track: "b1"}, allTime, future, constants.SortByCount, time.UTC)

	if got.Kind != "track" || got.AllTime.Plays != 3 {
		t.Fatalf("allTime = %+v (kind %q), want 3 plays, kind track", got.AllTime, got.Kind)
	}
	if got.BiggestDay == nil || got.BiggestDay.Day != "2023-01-11" || got.BiggestDay.Plays != 3 {
		t.Errorf("biggestDay = %+v, want 3 plays on 2023-01-11", got.BiggestDay)
	}
	if got.Albums != nil || got.TopTracks != nil {
		t.Errorf("tracks should have no albums or top tracks, got %+v / %+v", got.Albums, got.TopTracks)
	}
	// b1 is the most played track overall.
	if got.Range.Rank != 1 {
		t.Errorf("rank = %d, want 1", got.Range.Rank)
	}
}

func TestGenerateRange(t *testing.T) {
	start := time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)
	got := Generate(history, Target{Artist: "B"}, start, future, constants.SortByCount, time.UTC)

	if got.Range.Plays != 0 || got.Range.Rank != 0 || got.Range.Of != 2 {
		t.Errorf("range = %+v, want no plays, unranked of 2", got.Range)
	}
	if got.AllTime.Plays != 3 || got.First == nil {
		t.Errorf("all-time facts should ignore the range, got %+v first %+v", got.AllTime, got.First)
	}
	if len(got.Months) != 0 || got.BiggestDay != nil {
		t.Errorf("months = %+v biggestDay = %+v, want none", got.Months, got.BiggestDay)
	}
}

func TestResolveAlbumArtists(t *testing.T) {
	data := []parser.MinifiedSongData{
		play("2023-01-01T00:00:00Z", "Queen", "q1", "Greatest Hits", 200_000),
		play("2023-01-02T00:00:00Z", "ABBA", "ab1", "Greatest Hits", 200_000),
		play("2023-01-03T00:00:00Z", "X", "x1", "Mix Vol. 1", 200_000),
		play("2023-01-04T00:00:00Z", "Y", "y1", "Mix Vol. 1", 200_000),
		play("2023-01-05T00:00:00Z", "Solo", "s1", "Solo Album", 200_000),
	}
	// Spotify's answer: Queen's and ABBA's hits are different albums; the
	// mix tracks share one.
	albums := map[string]string{
		"spotify:track:q1":  "queen-hits",
		"spotify:track:ab1": "abba-hits",
		"spotify:track:x1":  "mix",
		"spotify:track:y1":  "mix",
	}
	var calls int
	lookup := func(uris []string) (map[string]string, error) {
		calls++
		out := map[string]string{}
		for _, u := range uris {
			out[u] = albums[u]
		}
		return out, nil
	}
	failing := func([]string) (map[string]string, error) {
		calls++
		return nil, errors.New("spotify down")
	}

	tests := []struct {
		name      string
		album     string
		anchor    string
		lookup    AlbumLookup
		want      []string
		wantOK    bool
		wantCalls int
	}{
		{name: "one artist needs no lookup", album: "Solo Album", anchor: "Solo", lookup: lookup, want: []string{"Solo"}, wantOK: true, wantCalls: 0},
		{name: "name clash stays apart", album: "Greatest Hits", anchor: "Queen", lookup: lookup, want: []string{"Queen"}, wantOK: true, wantCalls: 1},
		{name: "compilation merges", album: "Mix Vol. 1", anchor: "Y", lookup: lookup, want: []string{"Y", "X"}, wantOK: true, wantCalls: 1},
		{name: "lookup failure falls back to anchor", album: "Mix Vol. 1", anchor: "X", lookup: failing, want: []string{"X"}, wantOK: true, wantCalls: 1},
		{name: "anchor never played it", album: "Mix Vol. 1", anchor: "Queen", lookup: lookup, want: nil, wantOK: false, wantCalls: 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			calls = 0
			got, ok := ResolveAlbumArtists(data, tt.album, tt.anchor, tt.lookup)
			if ok != tt.wantOK || !slices.Equal(got, tt.want) {
				t.Errorf("got %v, %v; want %v, %v", got, ok, tt.want, tt.wantOK)
			}
			if calls != tt.wantCalls {
				t.Errorf("lookups = %d, want %d", calls, tt.wantCalls)
			}
		})
	}
}

func TestGenerateAlbum(t *testing.T) {
	data := []parser.MinifiedSongData{
		play("2023-01-01T00:00:00Z", "X", "x1", "Mix", 100_000),
		play("2023-01-02T00:00:00Z", "Y", "y1", "Mix", 100_000),
		play("2023-01-03T00:00:00Z", "Y", "y1", "Mix", 100_000),
		play("2023-01-04T00:00:00Z", "Z", "z1", "Big", 100_000),
		play("2023-01-05T00:00:00Z", "Z", "z2", "Big", 100_000),
		play("2023-01-06T00:00:00Z", "Y", "y2", "Own", 100_000),
	}
	target := Target{Artist: "X", Album: "Mix", AlbumArtists: []string{"X", "Y"}}
	got := Generate(data, target, allTime, future, constants.SortByCount, time.UTC)

	if got.Kind != KindAlbum || got.AllTime.Plays != 3 {
		t.Fatalf("kind %q, allTime %+v; want album with 3 plays", got.Kind, got.AllTime)
	}
	// Merged, Mix has 3 plays and outranks Big (2) and Own (1).
	if got.Range.Rank != 1 || got.Range.Of != 3 {
		t.Errorf("rank = %d of %d, want 1 of 3", got.Range.Rank, got.Range.Of)
	}
	if len(got.TopTracks) != 2 || got.TopTracks[0].TrackName != "y1" {
		t.Errorf("topTracks = %+v, want y1 first of 2", got.TopTracks)
	}
	if got.Albums != nil {
		t.Errorf("album pages have no albums list, got %+v", got.Albums)
	}
	if !slices.Equal(got.AlbumArtists, []string{"X", "Y"}) {
		t.Errorf("albumArtists = %v", got.AlbumArtists)
	}
}

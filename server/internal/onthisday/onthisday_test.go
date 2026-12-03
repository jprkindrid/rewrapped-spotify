package onthisday

import (
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

func play(ts time.Time, track, artist string) parser.MinifiedSongData {
	return parser.MinifiedSongData{
		Ts:              ts,
		MsPlayed:        60_000,
		TrackName:       track,
		ArtistName:      artist,
		SpotifyTrackURI: "spotify:track:" + track,
	}
}

func TestParseDay(t *testing.T) {
	tests := []struct {
		in        string
		wantMonth time.Month
		wantDay   int
		wantErr   bool
	}{
		{in: "12-02", wantMonth: time.December, wantDay: 2},
		{in: "02-29", wantMonth: time.February, wantDay: 29},
		{in: "02-30", wantErr: true},
		{in: "13-01", wantErr: true},
		{in: "2-3", wantErr: true},
		{in: "", wantErr: true},
	}
	for _, tt := range tests {
		t.Run(tt.in, func(t *testing.T) {
			m, d, err := ParseDay(tt.in)
			if tt.wantErr {
				if err == nil {
					t.Fatalf("ParseDay(%q) = %v %d, want error", tt.in, m, d)
				}
				return
			}
			if err != nil || m != tt.wantMonth || d != tt.wantDay {
				t.Fatalf("ParseDay(%q) = %v %d, %v; want %v %d", tt.in, m, d, err, tt.wantMonth, tt.wantDay)
			}
		})
	}
}

func TestForDayGroupsByYearNewestFirst(t *testing.T) {
	data := []parser.MinifiedSongData{
		play(time.Date(2021, 12, 2, 10, 0, 0, 0, time.UTC), "A", "Artist 1"),
		play(time.Date(2023, 12, 2, 9, 0, 0, 0, time.UTC), "B", "Artist 2"),
		play(time.Date(2023, 12, 2, 8, 30, 0, 0, time.UTC), "C", "Artist 2"),
		play(time.Date(2023, 12, 3, 8, 0, 0, 0, time.UTC), "Other day", "Artist 3"),
	}

	got := ForDay(data, time.December, 2, time.UTC)

	if len(got) != 2 || got[0].Year != 2023 || got[1].Year != 2021 {
		t.Fatalf("years = %+v, want 2023 then 2021", got)
	}
	y := got[0]
	if y.Plays != 2 || y.TotalMs != 120_000 {
		t.Errorf("2023 plays/ms = %d/%d, want 2/120000", y.Plays, y.TotalMs)
	}
	if y.First.TrackName != "C" || y.First.Time != "08:30" {
		t.Errorf("2023 first = %+v, want C at 08:30", y.First)
	}
	if len(y.Artists) != 1 || y.Artists[0].Name != "Artist 2" || y.Artists[0].Count != 2 {
		t.Errorf("2023 top artists = %+v, want Artist 2 with 2 plays", y.Artists)
	}
}

func TestForDayArtistTracksMostPlayedFirst(t *testing.T) {
	day := func(h int) time.Time { return time.Date(2024, 3, 10, h, 0, 0, 0, time.UTC) }
	data := []parser.MinifiedSongData{
		play(day(1), "Once", "Band"),
		play(day(2), "Twice", "Band"),
		play(day(3), "Twice", "Band"),
		play(day(4), "Solo", "Other"),
	}

	got := ForDay(data, time.March, 10, time.UTC)[0].ArtistTracks

	if want := []string{"Twice", "Once"}; !slices.Equal(got["Band"], want) {
		t.Errorf("Band tracks = %v, want %v", got["Band"], want)
	}
	if want := []string{"Solo"}; !slices.Equal(got["Other"], want) {
		t.Errorf("Other tracks = %v, want %v", got["Other"], want)
	}
}

func TestForDayUsesLocalCalendarDay(t *testing.T) {
	ny, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatalf("load location: %v", err)
	}
	// 02:00 UTC on Dec 3 is 9pm Dec 2 in New York.
	data := []parser.MinifiedSongData{
		play(time.Date(2022, 12, 3, 2, 0, 0, 0, time.UTC), "Late", "Night"),
	}

	tests := []struct {
		name string
		loc  *time.Location
		day  int
	}{
		{name: "new york sees dec 2", loc: ny, day: 2},
		{name: "utc sees dec 3", loc: time.UTC, day: 3},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := ForDay(data, time.December, tt.day, tt.loc)
			if len(got) != 1 {
				t.Fatalf("got %d years, want 1", len(got))
			}
		})
	}
	if got := ForDay(data, time.December, 2, ny); got[0].First.Time != "21:00" {
		t.Errorf("first time = %q, want local 21:00", got[0].First.Time)
	}
}

func TestForDayKeepsEveryEntry(t *testing.T) {
	const n = 8
	var data []parser.MinifiedSongData
	for i := range n {
		name := fmt.Sprintf("T%d", i)
		data = append(data, play(time.Date(2020, 5, 1, 12, i, 0, 0, time.UTC), name, name))
	}

	got := ForDay(data, time.May, 1, time.UTC)

	if len(got[0].Tracks) != n || len(got[0].Artists) != n {
		t.Fatalf("kept %d tracks, %d artists; want %d each",
			len(got[0].Tracks), len(got[0].Artists), n)
	}
}

func TestForDayNoMatches(t *testing.T) {
	data := []parser.MinifiedSongData{
		play(time.Date(2020, 5, 1, 12, 0, 0, 0, time.UTC), "A", "B"),
	}
	if got := ForDay(data, time.February, 29, time.UTC); len(got) != 0 {
		t.Fatalf("got %+v, want no years", got)
	}
}

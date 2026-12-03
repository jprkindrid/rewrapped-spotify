// Package onthisday answers "what was I listening to on this date in
// earlier years?".
package onthisday

import (
	"fmt"
	"sort"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
)

type FirstPlay struct {
	// Local time of day, "15:04".
	Time       string `json:"time"`
	TrackName  string `json:"trackName"`
	ArtistName string `json:"artistName"`
	URI        string `json:"uri"`
}

type YearEntry struct {
	Year    int       `json:"year"`
	TotalMs int       `json:"totalMs"`
	Plays   int       `json:"plays"`
	First   FirstPlay `json:"first"`
	// Every artist and track played that day, most played first. A single
	// day is small, so the client gets all of them and decides how many to
	// show.
	Artists []summary.ScoredEntry `json:"artists"`
	Tracks  []summary.ScoredEntry `json:"tracks"`
	// For each artist, the songs of theirs played that day, most played
	// first.
	ArtistTracks map[string][]string `json:"artistTracks"`
}

// ParseDay reads a "MM-DD" calendar day. Feb 29 is allowed: it simply only
// matches leap years.
func ParseDay(s string) (time.Month, int, error) {
	// 2000 is a leap year, so "02-29" parses.
	t, err := time.Parse("2006-01-02", "2000-"+s)
	if err != nil || len(s) != 5 {
		return 0, 0, fmt.Errorf("day must be MM-DD, got %q", s)
	}
	return t.Month(), t.Day(), nil
}

// ForDay groups listening on month/day by year, newest year first. Days are
// calendar days in loc, so a play at 11pm local time stays on that date
// even when it's already the next day in UTC.
func ForDay(data []parser.MinifiedSongData, month time.Month, day int, loc *time.Location) []YearEntry {
	byYear := make(map[int][]parser.MinifiedSongData)
	for _, entry := range data {
		local := entry.Ts.In(loc)
		if local.Month() == month && local.Day() == day {
			byYear[local.Year()] = append(byYear[local.Year()], entry)
		}
	}

	// Each year's plays are already only that day, so rank over all of them.
	var from time.Time
	until := time.Date(9999, 1, 1, 0, 0, 0, 0, time.UTC)

	years := make([]YearEntry, 0, len(byYear))
	for year, plays := range byYear {
		entry := YearEntry{
			Year:    year,
			Plays:   len(plays),
			Artists: summary.TopArtistsInRange(plays, from, until, constants.SortByCount),
			Tracks:  summary.TopTracksInRange(plays, from, until, constants.SortByCount),
		}
		entry.ArtistTracks = tracksByArtist(entry.Artists, entry.Tracks)

		first := plays[0]
		for _, p := range plays {
			entry.TotalMs += p.MsPlayed
			if p.Ts.Before(first.Ts) {
				first = p
			}
		}
		entry.First = FirstPlay{
			Time:       first.Ts.In(loc).Format("15:04"),
			TrackName:  first.TrackName,
			ArtistName: first.ArtistName,
			URI:        first.SpotifyTrackURI,
		}

		years = append(years, entry)
	}

	sort.Slice(years, func(i, j int) bool { return years[i].Year > years[j].Year })
	return years
}

// tracksByArtist lists each artist's track names, keeping the order of
// tracks (already ranked by plays).
func tracksByArtist(artists, tracks []summary.ScoredEntry) map[string][]string {
	out := make(map[string][]string, len(artists))
	for _, a := range artists {
		out[a.Name] = []string{}
	}
	for _, t := range tracks {
		if names, ok := out[t.ArtistName]; ok {
			out[t.ArtistName] = append(names, t.TrackName)
		}
	}
	return out
}

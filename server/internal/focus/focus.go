// Package focus narrows the listening history to one artist, track or
// album and computes everything the focus page shows about it.
package focus

import (
	"slices"
	"sort"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/listeningclock"
	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
	"github.com/jprkindrid/rewrapped-spotify/internal/streaks"
	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
)

// TopTracksLimit caps the track list on artist and album pages.
const TopTracksLimit = 10

const (
	KindArtist = "artist"
	KindTrack  = "track"
	KindAlbum  = "album"
)

// Target names what to focus on. Artists are matched on their exact name
// and tracks on name plus artist, the same way the rest of the app groups
// them, so a remaster with a different URI still counts as the same song.
// Albums are matched on name plus any of AlbumArtists (see
// ResolveAlbumArtists), so a compilation counts as one album.
type Target struct {
	// The artist the page was opened for. On album pages, the anchor.
	Artist string
	// At most one of Track and Album is set.
	Track string
	Album string
	// Album pages only: every artist credited on plays of this album. Empty
	// means just Artist.
	AlbumArtists []string
}

func (t Target) Kind() string {
	switch {
	case t.Track != "":
		return KindTrack
	case t.Album != "":
		return KindAlbum
	default:
		return KindArtist
	}
}

func (t Target) matches(e parser.MinifiedSongData) bool {
	switch t.Kind() {
	case KindTrack:
		return e.ArtistName == t.Artist && e.TrackName == t.Track
	case KindAlbum:
		if e.AlbumName != t.Album {
			return false
		}
		if len(t.AlbumArtists) == 0 {
			return e.ArtistName == t.Artist
		}
		return slices.Contains(t.AlbumArtists, e.ArtistName)
	default:
		return e.ArtistName == t.Artist
	}
}

// key is the target's name in a ranking. For artists and tracks it's the
// same key summary uses (artist, or "track - artist"), so ranks and
// tie-breaks agree with the Top page.
func (t Target) key() string {
	switch t.Kind() {
	case KindTrack:
		return t.Track + " - " + t.Artist
	case KindAlbum:
		return t.Album + " - " + t.Artist
	default:
		return t.Artist
	}
}

// keyOf is the ranking key for any play: the target's own key when the play
// is the target (so a multi-artist album ranks as one), otherwise the
// default grouping for the target's kind. "" means the play can't be ranked
// as that kind (no album name, say).
func (t Target) keyOf(e parser.MinifiedSongData) string {
	if t.matches(e) {
		return t.key()
	}
	switch t.Kind() {
	case KindTrack:
		return e.TrackName + " - " + e.ArtistName
	case KindAlbum:
		if e.AlbumName == "" {
			return ""
		}
		return e.AlbumName + " - " + e.ArtistName
	default:
		return e.ArtistName
	}
}

type Play struct {
	Day   string `json:"day"` // YYYY-MM-DD in the caller's zone
	Track string `json:"track"`
}

type Totals struct {
	Plays   int   `json:"plays"`
	TotalMs int64 `json:"totalMs"`
}

type RangeStats struct {
	Totals
	// Share of all listening time in the range, 0..1.
	Share float64 `json:"share"`
	// Rank among all artists (or tracks) in the range by the sort order;
	// 0 when it wasn't played in the range. Of is how many were ranked.
	Rank int `json:"rank"`
	Of   int `json:"of"`
}

type BiggestDay struct {
	Day     string `json:"day"`
	Plays   int    `json:"plays"`
	TotalMs int64  `json:"totalMs"`
}

type MonthEntry struct {
	Period  string `json:"period"` // "2024-3", like listeningtime
	TotalMs int64  `json:"totalMs"`
	Plays   int    `json:"plays"`
	// Share of everything you listened to that month, 0..1.
	Share float64 `json:"share"`
}

type YearRank struct {
	Year    int   `json:"year"`
	Rank    int   `json:"rank"`
	Plays   int   `json:"plays"`
	TotalMs int64 `json:"totalMs"`
}

type AlbumEntry struct {
	Name    string `json:"name"`
	Plays   int    `json:"plays"`
	TotalMs int64  `json:"totalMs"`
	URI     string `json:"uri"`
}

type Response struct {
	Kind   string `json:"kind"` // "artist", "track" or "album"
	Artist string `json:"artist"`
	Track  string `json:"track,omitempty"`
	Album  string `json:"album,omitempty"`
	// Album pages: everyone credited on it, the anchor artist first.
	AlbumArtists []string `json:"albumArtists,omitempty"`
	// One of its track URIs, for artwork and the Spotify link.
	URI string `json:"uri"`

	Range   RangeStats `json:"range"`
	AllTime Totals     `json:"allTime"`
	// All time, regardless of range. Nil when never played.
	First *Play `json:"first"`
	Last  *Play `json:"last"`

	// The rest cover the range only.
	BiggestDay *BiggestDay                 `json:"biggestDay"`
	Months     []MonthEntry                `json:"months"`
	Clock      []listeningclock.ClockEntry `json:"clock"`
	Streaks    streaks.StreaksResponse     `json:"streaks"`
	Albums     []AlbumEntry                `json:"albums"`
	TopTracks  []summary.ScoredEntry       `json:"topTracks"`
	// All time: where it ranked in each year it was played.
	YearRanks []YearRank `json:"yearRanks"`
}

// Generate builds the focus page for target over [start, end]. Days are
// read in loc so they match the caller's calendar.
func Generate(data []parser.MinifiedSongData, target Target, start, end time.Time, sortBy string, loc *time.Location) Response {
	res := Response{
		Kind:   target.Kind(),
		Artist: target.Artist,
		Track:  target.Track,
		Album:  target.Album,
	}
	if res.Kind == KindAlbum {
		res.AlbumArtists = target.AlbumArtists
		if len(res.AlbumArtists) == 0 {
			res.AlbumArtists = []string{target.Artist}
		}
	}

	var matched []parser.MinifiedSongData
	var rangeTotalMs int64
	firstIdx, lastIdx := -1, -1 // into matched
	monthAll := map[string]int64{}

	for _, e := range data {
		inRange := !e.Ts.Before(start) && !e.Ts.After(end)
		if inRange {
			rangeTotalMs += int64(e.MsPlayed)
			monthAll[e.Ts.Format("2006-1")] += int64(e.MsPlayed)
		}
		if !target.matches(e) {
			continue
		}
		matched = append(matched, e)
		if res.URI == "" {
			res.URI = e.SpotifyTrackURI
		}

		addPlay(&res.AllTime, e)
		i := len(matched) - 1
		if firstIdx < 0 || e.Ts.Before(matched[firstIdx].Ts) {
			firstIdx = i
		}
		if lastIdx < 0 || e.Ts.After(matched[lastIdx].Ts) {
			lastIdx = i
		}
		if inRange {
			addPlay(&res.Range.Totals, e)
		}
	}

	if firstIdx >= 0 {
		res.First = toPlay(matched[firstIdx], loc)
		res.Last = toPlay(matched[lastIdx], loc)
	}

	if rangeTotalMs > 0 {
		res.Range.Share = float64(res.Range.TotalMs) / float64(rangeTotalMs)
	}
	res.Range.Rank, res.Range.Of = rankInRange(data, target, start, end, sortBy)

	res.BiggestDay = biggestDay(matched, start, end, loc)
	res.Months = months(matched, monthAll, start, end)
	res.Clock = listeningclock.GenerateListeningClockData(matched, start, end)
	res.Streaks = streaks.GenerateStreaksData(matched, start, end, loc)
	res.YearRanks = yearRanks(data, target, sortBy, loc)

	if res.Kind != KindTrack {
		tracks := summary.TopTracksInRange(matched, start, end, sortBy)
		if len(tracks) > TopTracksLimit {
			tracks = tracks[:TopTracksLimit]
		}
		res.TopTracks = tracks
	}
	if res.Kind == KindArtist {
		res.Albums = albums(matched, start, end)
	}

	return res
}

func toPlay(e parser.MinifiedSongData, loc *time.Location) *Play {
	return &Play{Day: e.Ts.In(loc).Format(time.DateOnly), Track: e.TrackName}
}

func addPlay(t *Totals, e parser.MinifiedSongData) {
	t.Plays++
	t.TotalMs += int64(e.MsPlayed)
}

type score struct {
	count   int
	totalMs int64
}

func (s *score) add(e parser.MinifiedSongData) {
	s.count++
	s.totalMs += int64(e.MsPlayed)
}

// rankOf is key's rank among scores (1 + how many beat it), with the same
// name tie-break as summary's sort. 0 when key isn't in scores.
func rankOf(scores map[string]*score, key, sortBy string) int {
	mine, ok := scores[key]
	if !ok {
		return 0
	}
	rank := 1
	for k, s := range scores {
		if k == key {
			continue
		}
		a, b := int64(s.count), int64(mine.count)
		if sortBy == constants.SortByTime {
			a, b = s.totalMs, mine.totalMs
		}
		if a > b || (a == b && k < key) {
			rank++
		}
	}
	return rank
}

func rankInRange(data []parser.MinifiedSongData, target Target, start, end time.Time, sortBy string) (rank, of int) {
	scores := map[string]*score{}
	for _, e := range data {
		if e.Ts.Before(start) || e.Ts.After(end) {
			continue
		}
		k := target.keyOf(e)
		if k == "" {
			continue
		}
		if scores[k] == nil {
			scores[k] = &score{}
		}
		scores[k].add(e)
	}
	return rankOf(scores, target.key(), sortBy), len(scores)
}

func biggestDay(matched []parser.MinifiedSongData, start, end time.Time, loc *time.Location) *BiggestDay {
	days := map[string]*BiggestDay{}
	for _, e := range matched {
		if e.Ts.Before(start) || e.Ts.After(end) {
			continue
		}
		day := e.Ts.In(loc).Format(time.DateOnly)
		d := days[day]
		if d == nil {
			d = &BiggestDay{Day: day}
			days[day] = d
		}
		d.Plays++
		d.TotalMs += int64(e.MsPlayed)
	}
	var best *BiggestDay
	for _, d := range days {
		if best == nil || d.Plays > best.Plays ||
			(d.Plays == best.Plays && d.TotalMs > best.TotalMs) ||
			(d.Plays == best.Plays && d.TotalMs == best.TotalMs && d.Day < best.Day) {
			best = d
		}
	}
	return best
}

// months is one entry per calendar month from the first play in range to
// the last, gaps included, so a chart shows the quiet stretches too.
func months(matched []parser.MinifiedSongData, monthAll map[string]int64, start, end time.Time) []MonthEntry {
	totals := map[string]int64{}
	plays := map[string]int{}
	var lo, hi time.Time
	for _, e := range matched {
		if e.Ts.Before(start) || e.Ts.After(end) {
			continue
		}
		key := e.Ts.Format("2006-1")
		totals[key] += int64(e.MsPlayed)
		plays[key]++
		if lo.IsZero() || e.Ts.Before(lo) {
			lo = e.Ts
		}
		if e.Ts.After(hi) {
			hi = e.Ts
		}
	}
	out := []MonthEntry{}
	if lo.IsZero() {
		return out
	}
	// Month keys use each timestamp's own location, as listeningtime does,
	// so they line up with monthAll.
	cur := time.Date(lo.Year(), lo.Month(), 1, 0, 0, 0, 0, lo.Location())
	last := time.Date(hi.Year(), hi.Month(), 1, 0, 0, 0, 0, hi.Location())
	for !cur.After(last) {
		key := cur.Format("2006-1")
		m := MonthEntry{Period: key, TotalMs: totals[key], Plays: plays[key]}
		if all := monthAll[key]; all > 0 {
			m.Share = float64(m.TotalMs) / float64(all)
		}
		out = append(out, m)
		cur = cur.AddDate(0, 1, 0)
	}
	return out
}

func yearRanks(data []parser.MinifiedSongData, target Target, sortBy string, loc *time.Location) []YearRank {
	byYear := map[int]map[string]*score{}
	for _, e := range data {
		k := target.keyOf(e)
		if k == "" {
			continue
		}
		year := e.Ts.In(loc).Year()
		scores := byYear[year]
		if scores == nil {
			scores = map[string]*score{}
			byYear[year] = scores
		}
		if scores[k] == nil {
			scores[k] = &score{}
		}
		scores[k].add(e)
	}

	key := target.key()
	var out []YearRank
	for year, scores := range byYear {
		mine, ok := scores[key]
		if !ok {
			continue
		}
		out = append(out, YearRank{
			Year:    year,
			Rank:    rankOf(scores, key, sortBy),
			Plays:   mine.count,
			TotalMs: mine.totalMs,
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Year < out[j].Year })
	return out
}

func albums(matched []parser.MinifiedSongData, start, end time.Time) []AlbumEntry {
	byName := map[string]*AlbumEntry{}
	for _, e := range matched {
		if e.Ts.Before(start) || e.Ts.After(end) {
			continue
		}
		a := byName[e.AlbumName]
		if a == nil {
			a = &AlbumEntry{Name: e.AlbumName, URI: e.SpotifyTrackURI}
			byName[e.AlbumName] = a
		}
		a.Plays++
		a.TotalMs += int64(e.MsPlayed)
	}
	out := make([]AlbumEntry, 0, len(byName))
	for _, a := range byName {
		out = append(out, *a)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Plays != out[j].Plays {
			return out[i].Plays > out[j].Plays
		}
		return out[i].Name < out[j].Name
	})
	return out
}

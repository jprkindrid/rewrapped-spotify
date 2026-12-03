package discovery

import (
	"sort"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

type DiscoveryEntry struct {
	Name        string `json:"name"`
	FirstListen string `json:"firstListen"`
	FirstTrack  string `json:"firstTrack"`
	TotalMs     int    `json:"totalMs"`
	Count       int    `json:"count"`
	// URI is one of the artist's tracks: the images endpoint looks up an
	// artist's picture through a track.
	URI string `json:"uri"`
}

const DefaultLimit = 25

// GenerateDiscoveryData lists your top artists between start and end
// (inclusive), ranked by whichever sortBy names, with their plays and
// listening time inside that range. The first listen and first track are
// found across all of data, since they say when you found the artist, which
// may be before the range.
func GenerateDiscoveryData(data []parser.MinifiedSongData, start, end time.Time, sortBy string, limit int) []DiscoveryEntry {
	if limit <= 0 {
		limit = DefaultLimit
	}

	type artistStats struct {
		firstListen time.Time
		firstTrack  string
		totalMs     int
		count       int
		trackURI    string
	}

	statsByArtist := make(map[string]*artistStats)

	for _, entry := range data {
		stats, exists := statsByArtist[entry.ArtistName]
		if !exists {
			stats = &artistStats{
				firstListen: entry.Ts,
				firstTrack:  entry.TrackName,
			}
			statsByArtist[entry.ArtistName] = stats
		}

		if entry.Ts.Before(stats.firstListen) {
			stats.firstListen = entry.Ts
			stats.firstTrack = entry.TrackName
		}
		if stats.trackURI == "" {
			stats.trackURI = entry.SpotifyTrackURI
		}
		if !entry.Ts.Before(start) && !entry.Ts.After(end) {
			stats.totalMs += entry.MsPlayed
			stats.count++
		}
	}

	entries := make([]DiscoveryEntry, 0)
	firstListens := make(map[string]time.Time)
	for name, stats := range statsByArtist {
		// Not played in the range.
		if stats.count == 0 {
			continue
		}
		entries = append(entries, DiscoveryEntry{
			Name:        name,
			FirstListen: stats.firstListen.Format("2006-01-02"),
			FirstTrack:  stats.firstTrack,
			TotalMs:     stats.totalMs,
			Count:       stats.count,
			URI:         stats.trackURI,
		})
		firstListens[name] = stats.firstListen
	}

	sort.Slice(entries, func(i, j int) bool {
		a, b := entries[i], entries[j]
		if sortBy == constants.SortByTime {
			if a.TotalMs != b.TotalMs {
				return a.TotalMs > b.TotalMs
			}
			return a.Count > b.Count
		}
		if a.Count != b.Count {
			return a.Count > b.Count
		}
		return a.TotalMs > b.TotalMs
	})

	if len(entries) > limit {
		entries = entries[:limit]
	}

	// Sort on the full timestamp so artists found on the same day keep
	// their real order.
	sort.Slice(entries, func(i, j int) bool {
		a, b := firstListens[entries[i].Name], firstListens[entries[j].Name]
		if !a.Equal(b) {
			return a.Before(b)
		}
		return entries[i].Name < entries[j].Name
	})

	return entries
}

type ArtistTrackEntry struct {
	TrackName   string `json:"trackName"`
	FirstListen string `json:"firstListen"`
	TotalMs     int    `json:"totalMs"`
	Count       int    `json:"count"`
	URI         string `json:"uri"`
}

// ArtistTracks returns every track by artist, matched on the exact name as
// the rest of the app groups artists, in the order they were first played,
// across all of data.
func ArtistTracks(data []parser.MinifiedSongData, artist string) []ArtistTrackEntry {
	type trackStats struct {
		first   time.Time
		totalMs int
		count   int
		uri     string
	}

	statsByTrack := make(map[string]*trackStats)

	for _, entry := range data {
		if entry.ArtistName != artist {
			continue
		}

		stats, exists := statsByTrack[entry.TrackName]
		if !exists {
			stats = &trackStats{first: entry.Ts, uri: entry.SpotifyTrackURI}
			statsByTrack[entry.TrackName] = stats
		}
		if entry.Ts.Before(stats.first) {
			stats.first = entry.Ts
		}
		stats.totalMs += entry.MsPlayed
		stats.count++
	}

	names := make([]string, 0, len(statsByTrack))
	for name := range statsByTrack {
		names = append(names, name)
	}
	// Sort on the full timestamp, not the formatted day, so two tracks first
	// played on the same day keep their real order.
	sort.Slice(names, func(i, j int) bool {
		a, b := statsByTrack[names[i]], statsByTrack[names[j]]
		if !a.first.Equal(b.first) {
			return a.first.Before(b.first)
		}
		return names[i] < names[j]
	})

	entries := make([]ArtistTrackEntry, 0, len(names))
	for _, name := range names {
		stats := statsByTrack[name]
		entries = append(entries, ArtistTrackEntry{
			TrackName:   name,
			FirstListen: stats.first.Format("2006-01-02"),
			TotalMs:     stats.totalMs,
			Count:       stats.count,
			URI:         stats.uri,
		})
	}

	return entries
}

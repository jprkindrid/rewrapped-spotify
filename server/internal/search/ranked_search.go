package search

import (
	"sort"
	"strings"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

const (
	EntityArtist = "artist"
	EntityTrack  = "track"
	// Albums are grouped by name plus the play's artist, so a compilation
	// shows once per artist; the focus page merges them.
	EntityAlbum = "album"
)

// What a track search matches against. Artist searches always match the
// artist name, so Match only matters for tracks.
const (
	MatchTitle  = "title"
	MatchArtist = "artist"
)

const DefaultSearchLimit = 10

type RankedSearchOptions struct {
	Query  string
	Entity string
	SortBy string
	Start  time.Time
	End    time.Time
	Limit  int
	Offset int
	// Match is MatchTitle (the default) or MatchArtist. With MatchArtist a
	// track search returns the tracks whose artist name contains the query.
	Match string
}

type RankedSearchEntry struct {
	Name         string `json:"name"`
	TrackName    string `json:"trackName,omitempty"`
	AlbumName    string `json:"albumName,omitempty"`
	ArtistName   string `json:"artistName,omitempty"`
	FirstListen  string `json:"firstListen"`
	FirstTrack   string `json:"firstTrack,omitempty"`
	TotalMs      int    `json:"totalMs"`
	Count        int    `json:"count"`
	URI          string `json:"uri"`
	RangeCount   int    `json:"rangeCount"`
	RangeTotalMs int    `json:"rangeTotalMs"`
	RangeRank    int    `json:"rangeRank"`
	Entity       string `json:"entity"`
}

type rankedStats struct {
	name         string
	trackName    string
	albumName    string
	artistName   string
	firstListen  time.Time
	firstTrack   string
	totalMs      int
	count        int
	uri          string
	rangeCount   int
	rangeTotalMs int
}

func NormalizeMatch(raw string) string {
	if strings.ToLower(strings.TrimSpace(raw)) == MatchArtist {
		return MatchArtist
	}
	return MatchTitle
}

func NormalizeEntity(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "track", "tracks":
		return EntityTrack
	case "album", "albums":
		return EntityAlbum
	default:
		return EntityArtist
	}
}

func SearchRanked(data []parser.MinifiedSongData, opts RankedSearchOptions) []RankedSearchEntry {
	query := strings.ToLower(strings.TrimSpace(opts.Query))
	if query == "" {
		return []RankedSearchEntry{}
	}

	entity := NormalizeEntity(opts.Entity)
	limit := opts.Limit
	if limit <= 0 {
		limit = DefaultSearchLimit
	}
	if limit > constants.MaxLimit {
		limit = constants.MaxLimit
	}
	offset := max(opts.Offset, 0)
	match := NormalizeMatch(opts.Match)

	useRange := !opts.Start.IsZero() && !opts.End.IsZero()
	if useRange && opts.Start.After(opts.End) {
		return []RankedSearchEntry{}
	}

	statsByKey := make(map[string]*rankedStats)

	for _, entry := range data {
		key, _, name, trackName, artistName, uri := fieldsForEntity(entry, entity)
		albumName := ""
		if entity == EntityAlbum {
			albumName = entry.AlbumName
		}
		if key == "" {
			continue
		}

		stats, exists := statsByKey[key]
		if !exists {
			stats = &rankedStats{
				name:        name,
				trackName:   trackName,
				albumName:   albumName,
				artistName:  artistName,
				firstListen: entry.Ts,
				firstTrack:  entry.TrackName,
				uri:         uri,
			}
			statsByKey[key] = stats
		}

		if entry.Ts.Before(stats.firstListen) {
			stats.firstListen = entry.Ts
			stats.firstTrack = entry.TrackName
		}

		stats.totalMs += entry.MsPlayed
		stats.count++

		if useRange && !entry.Ts.Before(opts.Start) && !entry.Ts.After(opts.End) {
			stats.rangeCount++
			stats.rangeTotalMs += entry.MsPlayed
		}
	}

	entries := make([]RankedSearchEntry, 0, len(statsByKey))
	for _, stats := range statsByKey {
		if useRange && stats.rangeCount == 0 {
			continue
		}

		firstTrack := ""
		if entity == EntityArtist {
			firstTrack = stats.firstTrack
		}

		entries = append(entries, RankedSearchEntry{
			Name:         stats.name,
			TrackName:    stats.trackName,
			AlbumName:    stats.albumName,
			ArtistName:   stats.artistName,
			FirstListen:  stats.firstListen.Format("2006-01-02"),
			FirstTrack:   firstTrack,
			TotalMs:      stats.totalMs,
			Count:        stats.count,
			URI:          stats.uri,
			RangeCount:   stats.rangeCount,
			RangeTotalMs: stats.rangeTotalMs,
			Entity:       entity,
		})
	}

	sortBy := opts.SortBy
	if sortBy != constants.SortByTime {
		sortBy = constants.SortByCount
	}

	rankSorted := make([]RankedSearchEntry, len(entries))
	copy(rankSorted, entries)

	sort.Slice(rankSorted, func(i, j int) bool {
		iMetric := metricForSort(rankSorted[i], sortBy, useRange)
		jMetric := metricForSort(rankSorted[j], sortBy, useRange)
		if iMetric != jMetric {
			return iMetric > jMetric
		}
		return strings.ToLower(rankSorted[i].Name) < strings.ToLower(rankSorted[j].Name)
	})

	rankByKey := make(map[string]int, len(rankSorted))
	for i, item := range rankSorted {
		rankByKey[item.Entity+"::"+item.Name+"::"+item.ArtistName] = i + 1
	}

	matchedEntries := make([]RankedSearchEntry, 0, len(entries))
	for _, entry := range entries {
		if strings.Contains(strings.ToLower(matchField(entry, match)), query) {
			matchedEntries = append(matchedEntries, entry)
		}
	}

	sort.Slice(matchedEntries, func(i, j int) bool {
		iPrefix := strings.HasPrefix(strings.ToLower(matchField(matchedEntries[i], match)), query)
		jPrefix := strings.HasPrefix(strings.ToLower(matchField(matchedEntries[j], match)), query)
		if iPrefix != jPrefix {
			return iPrefix
		}

		iMetric := metricForSort(matchedEntries[i], sortBy, useRange)
		jMetric := metricForSort(matchedEntries[j], sortBy, useRange)
		if iMetric != jMetric {
			return iMetric > jMetric
		}
		return strings.ToLower(matchedEntries[i].Name) < strings.ToLower(matchedEntries[j].Name)
	})

	for i := range matchedEntries {
		matchedEntries[i].RangeRank = rankByKey[matchedEntries[i].Entity+"::"+matchedEntries[i].Name+"::"+matchedEntries[i].ArtistName]
	}

	if offset >= len(matchedEntries) {
		return []RankedSearchEntry{}
	}

	end := min(offset+limit, len(matchedEntries))

	return matchedEntries[offset:end]
}

func fieldsForEntity(entry parser.MinifiedSongData, entity string) (key, matchField, name, trackName, artistName, uri string) {
	if entity == EntityAlbum {
		if entry.AlbumName == "" {
			return // podcasts and the like have no album to group under
		}
		key = strings.ToLower(entry.AlbumName + "\x00" + entry.ArtistName)
		matchField = entry.AlbumName
		name = entry.AlbumName
		artistName = entry.ArtistName
		uri = entry.SpotifyTrackURI
		return
	}
	if entity == EntityTrack {
		key = strings.ToLower(entry.TrackName + "\x00" + entry.ArtistName)
		matchField = entry.TrackName
		name = entry.TrackName
		trackName = entry.TrackName
		artistName = entry.ArtistName
		uri = entry.SpotifyTrackURI
		return
	}

	key = strings.ToLower(entry.ArtistName)
	matchField = entry.ArtistName
	name = entry.ArtistName
	artistName = entry.ArtistName
	uri = entry.SpotifyTrackURI
	return
}

func metricForSort(entry RankedSearchEntry, sortBy string, useRange bool) int {
	if useRange {
		if sortBy == constants.SortByTime {
			return entry.RangeTotalMs
		}
		return entry.RangeCount
	}

	if sortBy == constants.SortByTime {
		return entry.TotalMs
	}
	return entry.Count
}

// matchField is the text a query is matched (and prefix-ranked) against.
func matchField(entry RankedSearchEntry, match string) string {
	if entry.Entity != EntityTrack {
		return entry.Name
	}
	if match == MatchArtist {
		return entry.ArtistName
	}
	if entry.TrackName != "" {
		return entry.TrackName
	}
	return entry.Name
}

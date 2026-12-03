package spotify

import (
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/cache"
	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
)

type MetaInfo struct {
	ItemURL  string
	ImageURL string
	// Tracks only: the Spotify page of the track's album. Tagged so artists,
	// which have none, leave it out instead of sending "".
	AlbumURL string `json:"AlbumURL,omitempty"`
}

const (
	// Spotify's limit for the several-tracks and several-artists endpoints.
	maxIDsPerRequest = 50
	// Image and page URLs for a track or artist rarely change, and a stale
	// picture is harmless, so lookups are kept for a day.
	metaCacheTTL = 24 * time.Hour
	// Each entry is three short strings; 20k is a few MB at most.
	metaCacheMaxItems = 20_000
)

func newMetaCache() *cache.TTLCache[MetaInfo] {
	return cache.NewTTLCache[MetaInfo](metaCacheTTL, metaCacheMaxItems)
}

type (
	fetchTracksFunc  func(uris []string) ([]Track, error)
	fetchArtistsFunc func(uris []string) ([]Artist, error)
)

func (c *SpotifyClient) GetSummaryTrackMetaData(pagedTracks []summary.ScoredEntry) ([]MetaInfo, error) {
	return trackMeta(pagedTracks, c.meta, c.getSeveralTracksData)
}

func (c *SpotifyClient) GetSummaryArtistMetaData(pagedArtists []summary.ScoredEntry) ([]MetaInfo, error) {
	return artistMeta(pagedArtists, c.meta, c.getSeveralTracksData, c.getSeveralArtistsData)
}

func trackKey(uri string) string { return "track:" + uri }

// An artist is found through one of their tracks and matched by name, so
// both go in the key: the same track can lead to different artists on a
// collaboration.
func artistKey(trackURI, name string) string {
	return "artist:" + trackURI + "|" + strings.ToLower(name)
}

// trackMeta returns art and links for each entry's track, in entry order.
// Only tracks missing from the cache are fetched. Entries without a URI
// (local files) get an empty MetaInfo.
func trackMeta(entries []summary.ScoredEntry, mc *cache.TTLCache[MetaInfo], fetch fetchTracksFunc) ([]MetaInfo, error) {
	var missing []string
	for _, e := range entries {
		if e.URI == "" {
			continue
		}
		if _, ok := mc.Get(trackKey(e.URI)); !ok {
			missing = append(missing, e.URI)
		}
	}

	if _, err := fetchTracks(dedupe(missing), mc, fetch); err != nil {
		return nil, err
	}

	meta := make([]MetaInfo, len(entries))
	for i, e := range entries {
		if e.URI != "" {
			meta[i], _ = mc.Get(trackKey(e.URI))
		}
	}
	return meta, nil
}

// fetchTracks asks Spotify for uris in chunks, caches each track's
// MetaInfo, and returns the tracks by the URI they were requested with.
// Tracks Spotify doesn't know are cached as empty so they aren't asked for
// again on every page.
func fetchTracks(uris []string, mc *cache.TTLCache[MetaInfo], fetch fetchTracksFunc) (map[string]Track, error) {
	byURI := make(map[string]Track, len(uris))
	for _, chunk := range chunks(uris, maxIDsPerRequest) {
		tracks, err := fetch(chunk)
		if err != nil {
			return nil, err
		}
		// Spotify answers in request order, with null for unknown IDs, so
		// match by position: the returned URI can differ when a track has
		// been relinked.
		for i, uri := range chunk {
			var t Track
			if i < len(tracks) {
				t = tracks[i]
			}
			if t.URI == "" {
				mc.Set(trackKey(uri), MetaInfo{})
				continue
			}
			byURI[uri] = t
			mc.Set(trackKey(uri), trackToMeta(t))
		}
	}
	return byURI, nil
}

func trackToMeta(t Track) MetaInfo {
	m := MetaInfo{
		ItemURL:  t.ExternalUrls.Spotify,
		AlbumURL: t.Album.ExternalUrls.Spotify,
	}
	if len(t.Album.Images) > 0 {
		m.ImageURL = t.Album.Images[0].URL
	}
	return m
}

// artistMeta returns each entry's artist picture and page, in entry order.
// Entries are summary-shaped: Name is the artist and URI one of their
// tracks. Uncached entries cost one tracks request (to find the artist)
// and one artists request, each for distinct IDs only.
func artistMeta(entries []summary.ScoredEntry, mc *cache.TTLCache[MetaInfo], fetchT fetchTracksFunc, fetchA fetchArtistsFunc) ([]MetaInfo, error) {
	var pending []summary.ScoredEntry
	for _, e := range entries {
		if e.URI == "" {
			continue
		}
		if _, ok := mc.Get(artistKey(e.URI, e.Name)); !ok {
			pending = append(pending, e)
		}
	}

	if len(pending) > 0 {
		trackURIs := make([]string, len(pending))
		for i, e := range pending {
			trackURIs[i] = e.URI
		}
		// The track lookup fills the track cache too, for free.
		tracks, err := fetchTracks(dedupe(trackURIs), mc, fetchT)
		if err != nil {
			return nil, err
		}

		artistURIOf := make(map[string]string, len(pending)) // artist key -> artist URI
		var artistURIs []string
		for _, e := range pending {
			key := artistKey(e.URI, e.Name)
			uri := pickArtist(tracks[e.URI], e.Name)
			if uri == "" {
				slog.Warn("no artist found for entry", "trackURI", e.URI, "name", e.Name)
				mc.Set(key, MetaInfo{})
				continue
			}
			artistURIOf[key] = uri
			artistURIs = append(artistURIs, uri)
		}

		artists := make(map[string]MetaInfo)
		for _, chunk := range chunks(dedupe(artistURIs), maxIDsPerRequest) {
			got, err := fetchA(chunk)
			if err != nil {
				return nil, fmt.Errorf("failed to get artists: %w", err)
			}
			for i, uri := range chunk {
				var m MetaInfo
				if i < len(got) && got[i].URI != "" {
					m.ItemURL = got[i].ExternalUrls.Spotify
					if len(got[i].Images) > 0 {
						m.ImageURL = got[i].Images[0].URL
					}
				}
				artists[uri] = m
			}
		}
		for key, uri := range artistURIOf {
			mc.Set(key, artists[uri])
		}
	}

	meta := make([]MetaInfo, len(entries))
	for i, e := range entries {
		if e.URI != "" {
			meta[i], _ = mc.Get(artistKey(e.URI, e.Name))
		}
	}
	return meta, nil
}

// pickArtist finds the credited artist named name on t, falling back to the
// first credit; "" when the track has none (or wasn't found).
func pickArtist(t Track, name string) string {
	for _, a := range t.Artists {
		if strings.EqualFold(a.Name, name) {
			return a.URI
		}
	}
	if len(t.Artists) > 0 {
		return t.Artists[0].URI
	}
	return ""
}

func dedupe(xs []string) []string {
	seen := make(map[string]bool, len(xs))
	out := xs[:0:0]
	for _, x := range xs {
		if !seen[x] {
			seen[x] = true
			out = append(out, x)
		}
	}
	return out
}

func chunks(xs []string, size int) [][]string {
	var out [][]string
	for len(xs) > 0 {
		n := min(size, len(xs))
		out = append(out, xs[:n])
		xs = xs[n:]
	}
	return out
}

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

	// Tracks only: who is credited, so an artist lookup can start from a
	// cached track. Unexported, so it never reaches the JSON response.
	credits []credit
}

type credit struct {
	uri  string
	name string
}

const (
	// Spotify's limit for the several-tracks and several-artists endpoints.
	maxIDsPerRequest = 50
	// Image and page URLs for a track or artist rarely change, and a stale
	// picture is harmless, so lookups are kept for a day.
	metaCacheTTL = 24 * time.Hour
	// Each entry is a few short strings; 20k is a few MB at most.
	metaCacheMaxItems = 20_000
)

type (
	fetchTracksFunc  func(uris []string) ([]Track, error)
	fetchArtistsFunc func(uris []string) ([]Artist, error)
)

// metaResolver answers image and link lookups from a shared cache, fetching
// only what is missing. Two layers keep Spotify traffic down when several
// lookups run at once (a page load fires a few):
//   - flight: a URI already being fetched is waited on, never fetched again;
//   - batcher: the URIs that do need fetching are held for batchWindow and
//     sent together, so separate lookups share a request.
type metaResolver struct {
	cache        *cache.TTLCache[MetaInfo]
	tracks       *flight
	artists      *flight
	trackBatch   *batcher
	artistBatch  *batcher
	fetchTracks  fetchTracksFunc
	fetchArtists fetchArtistsFunc
}

func newMetaResolver(fetchT fetchTracksFunc, fetchA fetchArtistsFunc) *metaResolver {
	r := &metaResolver{
		cache:        cache.NewTTLCache[MetaInfo](metaCacheTTL, metaCacheMaxItems),
		tracks:       newFlight(),
		artists:      newFlight(),
		fetchTracks:  fetchT,
		fetchArtists: fetchA,
	}
	r.trackBatch = newBatcher(r.loadTracks, batchWindow, maxIDsPerRequest)
	r.artistBatch = newBatcher(r.loadArtists, batchWindow, maxIDsPerRequest)
	return r
}

func (c *SpotifyClient) GetSummaryTrackMetaData(pagedTracks []summary.ScoredEntry) ([]MetaInfo, error) {
	return c.meta.trackMeta(pagedTracks)
}

func (c *SpotifyClient) GetSummaryArtistMetaData(pagedArtists []summary.ScoredEntry) ([]MetaInfo, error) {
	return c.meta.artistMeta(pagedArtists)
}

func trackKey(uri string) string  { return "track:" + uri }
func artistKey(uri string) string { return "artist:" + uri }

func (r *metaResolver) cached(key string) (MetaInfo, bool) { return r.cache.Get(key) }

// trackMeta returns art and links for each entry's track, in entry order.
// Entries without a URI (local files) get an empty MetaInfo.
func (r *metaResolver) trackMeta(entries []summary.ScoredEntry) ([]MetaInfo, error) {
	uris := entryURIs(entries)
	if err := r.ensureTracks("tracks", len(entries), uris); err != nil {
		return nil, err
	}
	meta := make([]MetaInfo, len(entries))
	for i, e := range entries {
		if e.URI != "" {
			meta[i], _ = r.cached(trackKey(e.URI))
		}
	}
	return meta, nil
}

// artistMeta returns each entry's artist picture and page, in entry order.
// Entries are summary-shaped: Name is the artist and URI one of their
// tracks, whose credits say which artist URI to look up (by name, falling
// back to the first credit, for collaborations).
func (r *metaResolver) artistMeta(entries []summary.ScoredEntry) ([]MetaInfo, error) {
	if err := r.ensureTracks("artist tracks", len(entries), entryURIs(entries)); err != nil {
		return nil, err
	}

	artistURIs := make([]string, len(entries))
	var need []string
	for i, e := range entries {
		if e.URI == "" {
			continue
		}
		t, _ := r.cached(trackKey(e.URI))
		uri := pickArtist(t.credits, e.Name)
		if uri == "" {
			slog.Warn("no artist found for entry", "trackURI", e.URI, "name", e.Name)
			continue
		}
		artistURIs[i] = uri
		need = append(need, uri)
	}

	need = dedupe(need)
	fetched, waited, err := r.artists.do(need,
		func(uri string) bool { _, ok := r.cached(artistKey(uri)); return ok },
		r.artistBatch.load)
	logLookup("artists", len(entries), len(need)-fetched-waited, fetched, waited)
	if err != nil {
		return nil, fmt.Errorf("failed to get artists: %w", err)
	}

	meta := make([]MetaInfo, len(entries))
	for i, uri := range artistURIs {
		if uri != "" {
			meta[i], _ = r.cached(artistKey(uri))
		}
	}
	return meta, nil
}

// ensureTracks gets every uri's track into the cache, sharing in-flight
// fetches with concurrent callers.
func (r *metaResolver) ensureTracks(kind string, entries int, uris []string) error {
	fetched, waited, err := r.tracks.do(uris,
		func(uri string) bool { _, ok := r.cached(trackKey(uri)); return ok },
		r.trackBatch.load)
	logLookup(kind, entries, len(uris)-fetched-waited, fetched, waited)
	return err
}

// loadTracks fetches uris from Spotify in chunks and caches each track.
// Tracks Spotify doesn't know are cached as empty, so they aren't asked for
// again on every page.
func (r *metaResolver) loadTracks(uris []string) error {
	for _, chunk := range chunks(uris, maxIDsPerRequest) {
		tracks, err := r.fetchTracks(chunk)
		if err != nil {
			return err
		}
		// Spotify answers in request order, with null for unknown IDs, so
		// match by position: the returned URI can differ when a track has
		// been relinked.
		for i, uri := range chunk {
			var m MetaInfo
			if i < len(tracks) && tracks[i].URI != "" {
				m = trackToMeta(tracks[i])
			}
			r.cache.Set(trackKey(uri), m)
		}
	}
	return nil
}

// loadArtists fetches artist uris from Spotify in chunks and caches each.
func (r *metaResolver) loadArtists(uris []string) error {
	for _, chunk := range chunks(uris, maxIDsPerRequest) {
		got, err := r.fetchArtists(chunk)
		if err != nil {
			return err
		}
		for i, uri := range chunk {
			var m MetaInfo
			if i < len(got) && got[i].URI != "" {
				m.ItemURL = got[i].ExternalUrls.Spotify
				if len(got[i].Images) > 0 {
					m.ImageURL = got[i].Images[0].URL
				}
			}
			r.cache.Set(artistKey(uri), m)
		}
	}
	return nil
}

func trackToMeta(t Track) MetaInfo {
	m := MetaInfo{
		ItemURL:  t.ExternalUrls.Spotify,
		AlbumURL: t.Album.ExternalUrls.Spotify,
	}
	if len(t.Album.Images) > 0 {
		m.ImageURL = t.Album.Images[0].URL
	}
	for _, a := range t.Artists {
		m.credits = append(m.credits, credit{uri: a.URI, name: a.Name})
	}
	return m
}

// pickArtist finds the credit named name, falling back to the first credit;
// "" when there are none (or the track wasn't found).
func pickArtist(credits []credit, name string) string {
	for _, c := range credits {
		if strings.EqualFold(c.name, name) {
			return c.uri
		}
	}
	if len(credits) > 0 {
		return credits[0].uri
	}
	return ""
}

func entryURIs(entries []summary.ScoredEntry) []string {
	var uris []string
	for _, e := range entries {
		if e.URI != "" {
			uris = append(uris, e.URI)
		}
	}
	return dedupe(uris)
}

// logLookup records how one lookup was answered: from the cache, by
// fetching, or by waiting on another request's fetch.
func logLookup(kind string, entries, cached, fetched, waited int) {
	slog.Info("spotify meta lookup", "kind", kind, "entries", entries,
		"cached", cached, "fetched", fetched, "waited", waited)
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

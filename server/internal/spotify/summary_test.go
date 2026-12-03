package spotify

import (
	"encoding/json"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
)

func fakeTrack(uri string, credits ...Artist) Track {
	t := Track{URI: uri, Artists: credits}
	t.ExternalUrls.Spotify = "https://open.spotify.com/track/" + uri
	t.Album.ExternalUrls.Spotify = "https://open.spotify.com/album/of-" + uri
	t.Album.Images = []Image{{URL: "img-" + uri}}
	return t
}

// fakeSpotify answers from known, in request order with a zero value for
// unknown IDs (as Spotify sends null), and logs each call. delay makes
// calls slow enough for concurrent lookups to overlap.
type fakeSpotify struct {
	mu      sync.Mutex
	tracks  map[string]Track
	artists map[string]Artist
	calls   [][]string
	delay   time.Duration
}

func (f *fakeSpotify) record(uris []string) {
	time.Sleep(f.delay)
	f.mu.Lock()
	f.calls = append(f.calls, slices.Clone(uris))
	f.mu.Unlock()
}

func (f *fakeSpotify) fetchTracks(uris []string) ([]Track, error) {
	f.record(uris)
	out := make([]Track, len(uris))
	for i, u := range uris {
		out[i] = f.tracks[u]
	}
	return out, nil
}

func (f *fakeSpotify) fetchArtists(uris []string) ([]Artist, error) {
	f.record(uris)
	out := make([]Artist, len(uris))
	for i, u := range uris {
		out[i] = f.artists[u]
	}
	return out, nil
}

func (f *fakeSpotify) resolver() *metaResolver {
	return newMetaResolver(f.fetchTracks, f.fetchArtists)
}

func entry(uri, name string) summary.ScoredEntry {
	return summary.ScoredEntry{URI: uri, Name: name}
}

func TestTrackMetaCachesAndDedupes(t *testing.T) {
	a := Artist{URI: "a1", Name: "A"}
	f := &fakeSpotify{tracks: map[string]Track{
		"t1": fakeTrack("t1", a),
		"t2": fakeTrack("t2", a),
	}}
	r := f.resolver()

	tests := []struct {
		name      string
		entries   []summary.ScoredEntry
		wantCalls [][]string // cumulative
	}{
		{
			name:      "first batch fetches each URI once",
			entries:   []summary.ScoredEntry{entry("t1", ""), entry("t1", ""), entry("t2", "")},
			wantCalls: [][]string{{"t1", "t2"}},
		},
		{
			name:      "overlapping batch fetches only the new URI",
			entries:   []summary.ScoredEntry{entry("t2", ""), entry("t9", ""), entry("", "local file")},
			wantCalls: [][]string{{"t1", "t2"}, {"t9"}},
		},
		{
			name:      "unknown tracks are remembered too",
			entries:   []summary.ScoredEntry{entry("t9", ""), entry("t1", "")},
			wantCalls: [][]string{{"t1", "t2"}, {"t9"}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			meta, err := r.trackMeta(tt.entries)
			if err != nil {
				t.Fatal(err)
			}
			if len(meta) != len(tt.entries) {
				t.Fatalf("got %d results for %d entries", len(meta), len(tt.entries))
			}
			for i, e := range tt.entries {
				want := ""
				if _, known := f.tracks[e.URI]; known {
					want = "img-" + e.URI
				}
				if meta[i].ImageURL != want {
					t.Errorf("meta[%d].ImageURL = %q, want %q", i, meta[i].ImageURL, want)
				}
			}
			if !slices.EqualFunc(f.calls, tt.wantCalls, slices.Equal) {
				t.Errorf("calls = %v, want %v", f.calls, tt.wantCalls)
			}
		})
	}
}

func TestCreditsStayOutOfJSON(t *testing.T) {
	m := trackToMeta(fakeTrack("t1", Artist{URI: "a1", Name: "Secret Name"}))
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(b), "Secret Name") || strings.Contains(string(b), "credits") {
		t.Errorf("credits leaked into JSON: %s", b)
	}
	if !strings.Contains(string(b), `"AlbumURL":"https://open.spotify.com/album/of-t1"`) {
		t.Errorf("AlbumURL missing from JSON: %s", b)
	}
}

func TestArtistMeta(t *testing.T) {
	a, b := Artist{URI: "a1", Name: "A"}, Artist{URI: "a2", Name: "B"}
	f := &fakeSpotify{
		tracks: map[string]Track{
			"t1": fakeTrack("t1", a),
			"t2": fakeTrack("t2", a),
			"t3": fakeTrack("t3", a, b), // a collaboration
		},
		artists: map[string]Artist{
			"a1": {URI: "a1", Images: []Image{{URL: "pic-a1"}}},
			"a2": {URI: "a2", Images: []Image{{URL: "pic-a2"}}},
		},
	}
	r := f.resolver()

	entries := []summary.ScoredEntry{
		entry("t1", "A"),
		entry("t2", "a"), // same artist via another track, different case
		entry("t3", "B"), // second credit on the collaboration
	}
	meta, err := r.artistMeta(entries)
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"pic-a1", "pic-a1", "pic-a2"}
	for i := range want {
		if meta[i].ImageURL != want[i] {
			t.Errorf("meta[%d].ImageURL = %q, want %q", i, meta[i].ImageURL, want[i])
		}
	}
	wantCalls := [][]string{{"t1", "t2", "t3"}, {"a1", "a2"}}
	if !slices.EqualFunc(f.calls, wantCalls, slices.Equal) {
		t.Errorf("calls = %v, want %v", f.calls, wantCalls)
	}

	// Everything is cached now: a repeat makes no calls, and the tracks
	// looked up on the way serve track lookups too.
	if _, err := r.artistMeta(entries); err != nil {
		t.Fatal(err)
	}
	if _, err := r.trackMeta(entries); err != nil {
		t.Fatal(err)
	}
	if len(f.calls) != 2 {
		t.Errorf("calls after repeat = %v, want no new ones", f.calls)
	}
}

func TestArtistMetaReusesCachedTracks(t *testing.T) {
	a := Artist{URI: "a1", Name: "A"}
	f := &fakeSpotify{
		tracks:  map[string]Track{"t1": fakeTrack("t1", a)},
		artists: map[string]Artist{"a1": {URI: "a1", Images: []Image{{URL: "pic-a1"}}}},
	}
	r := f.resolver()

	if _, err := r.trackMeta([]summary.ScoredEntry{entry("t1", "")}); err != nil {
		t.Fatal(err)
	}
	// The track's credits are cached, so only the artist is fetched.
	if _, err := r.artistMeta([]summary.ScoredEntry{entry("t1", "A")}); err != nil {
		t.Fatal(err)
	}
	wantCalls := [][]string{{"t1"}, {"a1"}}
	if !slices.EqualFunc(f.calls, wantCalls, slices.Equal) {
		t.Errorf("calls = %v, want %v", f.calls, wantCalls)
	}
}

// Lookups running at the same time must not fetch the same URI twice: the
// later ones wait for the fetch already under way.
func TestConcurrentLookupsShareFetches(t *testing.T) {
	a := Artist{URI: "a1", Name: "A"}
	f := &fakeSpotify{
		tracks: map[string]Track{
			"t1": fakeTrack("t1", a), "t2": fakeTrack("t2", a), "t3": fakeTrack("t3", a),
		},
		artists: map[string]Artist{"a1": {URI: "a1", Images: []Image{{URL: "pic-a1"}}}},
		delay:   50 * time.Millisecond,
	}
	r := f.resolver()

	var wg sync.WaitGroup
	for i := range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			// Half look up tracks, half artists, all overlapping.
			if i%2 == 0 {
				_, _ = r.trackMeta([]summary.ScoredEntry{entry("t1", ""), entry("t2", ""), entry("t3", "")})
			} else {
				_, _ = r.artistMeta([]summary.ScoredEntry{entry("t2", "A"), entry("t3", "A")})
			}
		}()
	}
	wg.Wait()

	seen := map[string]int{}
	for _, c := range f.calls {
		for _, uri := range c {
			seen[uri]++
		}
	}
	for uri, n := range seen {
		if n != 1 {
			t.Errorf("%s fetched %d times, want once (calls: %v)", uri, n, f.calls)
		}
	}
}

func TestChunks(t *testing.T) {
	got := chunks(make([]string, 120), maxIDsPerRequest)
	if len(got) != 3 || len(got[0]) != 50 || len(got[2]) != 20 {
		t.Errorf("got %d chunks, want sizes 50, 50, 20", len(got))
	}
}

// Lookups for different URIs that arrive together share one request.
func TestConcurrentLookupsShareRequests(t *testing.T) {
	a := Artist{URI: "a1", Name: "A"}
	tracks := map[string]Track{}
	for _, u := range []string{"t1", "t2", "t3", "t4", "t5", "t6"} {
		tracks[u] = fakeTrack(u, a)
	}
	f := &fakeSpotify{tracks: tracks}
	r := f.resolver()

	var wg sync.WaitGroup
	for _, batch := range [][]string{{"t1", "t2"}, {"t3", "t4"}, {"t5", "t6"}} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			entries := make([]summary.ScoredEntry, len(batch))
			for i, u := range batch {
				entries[i] = entry(u, "")
			}
			if _, err := r.trackMeta(entries); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()

	if len(f.calls) != 1 || len(f.calls[0]) != 6 {
		t.Errorf("calls = %v, want one request for all 6 tracks", f.calls)
	}
}

package spotify

import (
	"slices"
	"testing"

	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
)

func fakeTrack(uri, artistURI, artistName string) Track {
	t := Track{URI: uri}
	t.ExternalUrls.Spotify = "https://open.spotify.com/track/" + uri
	t.Album.ExternalUrls.Spotify = "https://open.spotify.com/album/of-" + uri
	t.Album.Images = []Image{{URL: "img-" + uri}}
	t.Artists = []Artist{{URI: artistURI, Name: artistName}}
	return t
}

// recorder fakes Spotify: it answers from known, in request order with a
// zero value for unknown IDs (as Spotify sends null), and logs each call.
type recorder struct {
	tracks  map[string]Track
	artists map[string]Artist
	calls   [][]string
}

func (r *recorder) fetchTracks(uris []string) ([]Track, error) {
	r.calls = append(r.calls, slices.Clone(uris))
	out := make([]Track, len(uris))
	for i, u := range uris {
		out[i] = r.tracks[u]
	}
	return out, nil
}

func (r *recorder) fetchArtists(uris []string) ([]Artist, error) {
	r.calls = append(r.calls, slices.Clone(uris))
	out := make([]Artist, len(uris))
	for i, u := range uris {
		out[i] = r.artists[u]
	}
	return out, nil
}

func entry(uri, name string) summary.ScoredEntry {
	return summary.ScoredEntry{URI: uri, Name: name}
}

func TestTrackMetaCachesAndDedupes(t *testing.T) {
	r := &recorder{tracks: map[string]Track{
		"t1": fakeTrack("t1", "a1", "A"),
		"t2": fakeTrack("t2", "a1", "A"),
	}}
	mc := newMetaCache()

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
			meta, err := trackMeta(tt.entries, mc, r.fetchTracks)
			if err != nil {
				t.Fatal(err)
			}
			if len(meta) != len(tt.entries) {
				t.Fatalf("got %d results for %d entries", len(meta), len(tt.entries))
			}
			for i, e := range tt.entries {
				want := ""
				if _, known := r.tracks[e.URI]; known {
					want = "img-" + e.URI
				}
				if meta[i].ImageURL != want {
					t.Errorf("meta[%d].ImageURL = %q, want %q", i, meta[i].ImageURL, want)
				}
			}
			if !slices.EqualFunc(r.calls, tt.wantCalls, slices.Equal) {
				t.Errorf("calls = %v, want %v", r.calls, tt.wantCalls)
			}
		})
	}
	if got := mustMeta(t, mc, "t1").AlbumURL; got != "https://open.spotify.com/album/of-t1" {
		t.Errorf("AlbumURL = %q", got)
	}
}

func mustMeta(t *testing.T, mc interface {
	Get(string) (MetaInfo, bool)
}, uri string) MetaInfo {
	t.Helper()
	m, ok := mc.Get(trackKey(uri))
	if !ok {
		t.Fatalf("%s not cached", uri)
	}
	return m
}

func TestArtistMeta(t *testing.T) {
	collab := fakeTrack("t3", "a1", "A")
	collab.Artists = append(collab.Artists, Artist{URI: "a2", Name: "B"})
	r := &recorder{
		tracks: map[string]Track{
			"t1": fakeTrack("t1", "a1", "A"),
			"t2": fakeTrack("t2", "a1", "A"),
			"t3": collab,
		},
		artists: map[string]Artist{
			"a1": {URI: "a1", Images: []Image{{URL: "pic-a1"}}},
			"a2": {URI: "a2", Images: []Image{{URL: "pic-a2"}}},
		},
	}
	mc := newMetaCache()

	entries := []summary.ScoredEntry{
		entry("t1", "A"),
		entry("t2", "a"), // same artist via another track, different case
		entry("t3", "B"), // second credit on a collaboration
	}
	meta, err := artistMeta(entries, mc, r.fetchTracks, r.fetchArtists)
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
	if !slices.EqualFunc(r.calls, wantCalls, slices.Equal) {
		t.Errorf("calls = %v, want %v", r.calls, wantCalls)
	}

	// Everything is cached now: a repeat makes no calls, and the tracks
	// looked up on the way are cached as tracks too.
	if _, err := artistMeta(entries, mc, r.fetchTracks, r.fetchArtists); err != nil {
		t.Fatal(err)
	}
	if _, err := trackMeta(entries, mc, r.fetchTracks); err != nil {
		t.Fatal(err)
	}
	if len(r.calls) != 2 {
		t.Errorf("calls after repeat = %v, want no new ones", r.calls)
	}
}

func TestChunks(t *testing.T) {
	xs := make([]string, 120)
	got := chunks(xs, maxIDsPerRequest)
	if len(got) != 3 || len(got[0]) != 50 || len(got[2]) != 20 {
		t.Errorf("chunk sizes = %d, want 50, 50, 20", len(got))
	}
}

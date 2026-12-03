package focus

import (
	"sort"

	"github.com/jprkindrid/rewrapped-spotify/internal/parser"
)

// AlbumLookup maps track URIs to an album identity: any string that is the
// same for tracks on the same album (the Spotify album URL works). Missing
// or "" means unknown.
type AlbumLookup func(trackURIs []string) (map[string]string, error)

// ResolveAlbumArtists works out who is credited on album, starting from
// anchor. Each play names only the track's main artist, so a compilation's
// plays are spread over many artists, while unrelated albums can share a
// name ("Greatest Hits"). When the name appears under more than one artist,
// one track per artist is looked up and only those on the anchor's album
// are kept. Without a lookup, or if it fails, the answer is the anchor
// alone. The anchor comes first; ok is false when the anchor never played
// the album.
func ResolveAlbumArtists(data []parser.MinifiedSongData, album, anchor string, lookup AlbumLookup) (artists []string, ok bool) {
	repTrack := map[string]string{} // artist -> one of their track URIs on it
	for _, e := range data {
		if e.AlbumName != album {
			continue
		}
		if uri, seen := repTrack[e.ArtistName]; !seen || uri == "" {
			repTrack[e.ArtistName] = e.SpotifyTrackURI
		}
	}
	anchorURI, played := repTrack[anchor]
	if !played {
		return nil, false
	}
	if len(repTrack) == 1 || lookup == nil || anchorURI == "" {
		return []string{anchor}, true
	}

	uris := make([]string, 0, len(repTrack))
	for _, uri := range repTrack {
		if uri != "" {
			uris = append(uris, uri)
		}
	}
	sort.Strings(uris) // stable request order, friendlier to the cache log
	ids, err := lookup(uris)
	anchorID := ids[anchorURI]
	if err != nil || anchorID == "" {
		return []string{anchor}, true
	}

	var others []string
	for artist, uri := range repTrack {
		if artist != anchor && uri != "" && ids[uri] == anchorID {
			others = append(others, artist)
		}
	}
	sort.Strings(others)
	return append([]string{anchor}, others...), true
}

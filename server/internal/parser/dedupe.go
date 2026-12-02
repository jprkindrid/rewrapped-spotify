package parser

// streamKey identifies a single stream. Spotify's export has no stream ID, so
// we use the end timestamp, the track, and how long it played: the same track
// ending at the same millisecond with the same play time is the same stream
// counted twice (e.g. a file uploaded twice, or a zip plus a JSON from it).
//
// Ts is stored as UnixMilli rather than time.Time because == on time.Time also
// compares the location, so equal instants could look different.
type streamKey struct {
	tsMilli   int64
	trackURI  string
	trackName string
	msPlayed  int
}

// DedupeStreams returns data with repeated streams removed, keeping the first
// occurrence of each and preserving order.
func DedupeStreams(data []MinifiedSongData) []MinifiedSongData {
	if len(data) == 0 {
		return data
	}

	seen := make(map[streamKey]struct{}, len(data))
	out := make([]MinifiedSongData, 0, len(data))

	for _, d := range data {
		k := streamKey{
			tsMilli:   d.Ts.UnixMilli(),
			trackURI:  d.SpotifyTrackURI,
			trackName: d.TrackName,
			msPlayed:  d.MsPlayed,
		}
		if _, dup := seen[k]; dup {
			continue
		}
		seen[k] = struct{}{}
		out = append(out, d)
	}

	return out
}

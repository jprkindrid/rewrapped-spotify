package parser

import (
	"testing"
	"time"
)

func TestDedupeStreams(t *testing.T) {
	ts := time.Date(2024, 3, 1, 12, 0, 0, 0, time.UTC)
	a := MinifiedSongData{Ts: ts, TrackName: "A", SpotifyTrackURI: "spotify:track:a", MsPlayed: 180000}
	b := MinifiedSongData{Ts: ts.Add(3 * time.Minute), TrackName: "B", SpotifyTrackURI: "spotify:track:b", MsPlayed: 200000}

	// Same instant, different location: must still count as a duplicate.
	aOtherZone := a
	aOtherZone.Ts = ts.In(time.FixedZone("EST", -5*60*60))

	// Same track and time but a different play length: a distinct stream.
	aShorter := a
	aShorter.MsPlayed = 1000

	tests := []struct {
		name string
		in   []MinifiedSongData
		want []MinifiedSongData
	}{
		{"nil input", nil, nil},
		{"no duplicates", []MinifiedSongData{a, b}, []MinifiedSongData{a, b}},
		{"exact duplicate removed", []MinifiedSongData{a, b, a}, []MinifiedSongData{a, b}},
		{"whole file uploaded twice", []MinifiedSongData{a, b, a, b}, []MinifiedSongData{a, b}},
		{"same instant in another zone", []MinifiedSongData{a, aOtherZone}, []MinifiedSongData{a}},
		{"different ms_played kept", []MinifiedSongData{a, aShorter}, []MinifiedSongData{a, aShorter}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := DedupeStreams(tt.in)
			if len(got) != len(tt.want) {
				t.Fatalf("got %d entries, want %d", len(got), len(tt.want))
			}
			for i := range got {
				if got[i].TrackName != tt.want[i].TrackName || got[i].MsPlayed != tt.want[i].MsPlayed {
					t.Errorf("entry %d: got %+v, want %+v", i, got[i], tt.want[i])
				}
			}
		})
	}
}

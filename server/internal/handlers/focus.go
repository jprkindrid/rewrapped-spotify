package handlers

import (
	"net/http"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/focus"
	"github.com/jprkindrid/rewrapped-spotify/internal/spotify"
	"github.com/jprkindrid/rewrapped-spotify/internal/summary"
	"github.com/jprkindrid/rewrapped-spotify/internal/utils"
	"github.com/jprkindrid/rewrapped-spotify/internal/validation"
)

// HandlerFocus returns everything about one artist (?artist=), track
// (?artist=&track=) or album (?artist=&album=) within the range, plus a few
// all-time facts. For albums, artist is the anchor the album is resolved
// from (see focus.ResolveAlbumArtists).
func (cfg *ApiConfig) HandlerFocus(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	userID, ok := ctx.Value(constants.UserIDKey).(string)
	if !ok || userID == "" {
		utils.RespondWithError(w, http.StatusUnauthorized, "No user ID in session", nil)
		return
	}

	q := r.URL.Query()
	target := focus.Target{Artist: q.Get("artist"), Track: q.Get("track"), Album: q.Get("album")}
	if target.Artist == "" {
		utils.RespondWithError(w, http.StatusBadRequest, "artist is required", nil)
		return
	}
	if target.Track != "" && target.Album != "" {
		utils.RespondWithError(w, http.StatusBadRequest, "pass track or album, not both", nil)
		return
	}

	timeParams, err := validation.ValidateTimeRange(r)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, err.Error(), err)
		return
	}
	sortParams := validation.ValidateSortParam(r)

	// Missing or unknown zones fall back to UTC, as in HandlerStreaks.
	loc, err := time.LoadLocation(q.Get("tz"))
	if err != nil {
		loc = time.UTC
	}

	data, status, err := cfg.loadUserData(ctx, userID)
	if err != nil {
		utils.RespondWithError(w, status, err.Error(), err)
		return
	}

	if target.Album != "" {
		artists, ok := focus.ResolveAlbumArtists(data, target.Album, target.Artist, cfg.albumLookup())
		if !ok {
			utils.RespondWithError(w, http.StatusNotFound, "nothing by that name in your history", nil)
			return
		}
		target.AlbumArtists = artists
	}

	res := focus.Generate(data, target, timeParams.Start, timeParams.End, sortParams.SortBy, loc)
	if res.AllTime.Plays == 0 {
		utils.RespondWithError(w, http.StatusNotFound, "nothing by that name in your history", nil)
		return
	}
	utils.RespondWithJSON(w, http.StatusOK, res)
}

// albumLookup tells albums apart by their Spotify album URL, through the
// cached track metadata lookup, so repeat visits cost no Spotify calls.
func (cfg *ApiConfig) albumLookup() focus.AlbumLookup {
	return func(trackURIs []string) (map[string]string, error) {
		entries := make([]summary.ScoredEntry, len(trackURIs))
		for i, uri := range trackURIs {
			entries[i] = summary.ScoredEntry{URI: uri}
		}
		meta, err := spotify.GetClient(cfg.Env).GetSummaryTrackMetaData(entries)
		if err != nil {
			return nil, err
		}
		out := make(map[string]string, len(meta))
		for i, m := range meta {
			out[trackURIs[i]] = m.AlbumURL
		}
		return out, nil
	}
}

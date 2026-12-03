package handlers

import (
	"net/http"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/focus"
	"github.com/jprkindrid/rewrapped-spotify/internal/utils"
	"github.com/jprkindrid/rewrapped-spotify/internal/validation"
)

// HandlerFocus returns everything about one artist (?artist=) or one track
// (?artist=&track=) within the range, plus a few all-time facts.
func (cfg *ApiConfig) HandlerFocus(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	userID, ok := ctx.Value(constants.UserIDKey).(string)
	if !ok || userID == "" {
		utils.RespondWithError(w, http.StatusUnauthorized, "No user ID in session", nil)
		return
	}

	q := r.URL.Query()
	target := focus.Target{Artist: q.Get("artist"), Track: q.Get("track")}
	if target.Artist == "" {
		utils.RespondWithError(w, http.StatusBadRequest, "artist is required", nil)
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

	res := focus.Generate(data, target, timeParams.Start, timeParams.End, sortParams.SortBy, loc)
	if res.AllTime.Plays == 0 {
		utils.RespondWithError(w, http.StatusNotFound, "nothing by that name in your history", nil)
		return
	}
	utils.RespondWithJSON(w, http.StatusOK, res)
}

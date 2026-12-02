package handlers

import (
	"net/http"
	"time"
	// Embeds the IANA time zone database so LoadLocation works even when the
	// runtime image has no /usr/share/zoneinfo.
	_ "time/tzdata"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/streaks"
	"github.com/jprkindrid/rewrapped-spotify/internal/utils"
	"github.com/jprkindrid/rewrapped-spotify/internal/validation"
)

func (cfg *ApiConfig) HandlerStreaks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	userID, ok := ctx.Value(constants.UserIDKey).(string)
	if !ok || userID == "" {
		utils.RespondWithError(w, http.StatusUnauthorized, "No user ID in session", nil)
		return
	}

	data, status, err := cfg.loadUserData(ctx, userID)
	if err != nil {
		utils.RespondWithError(w, status, err.Error(), err)
		return
	}

	timeParams, err := validation.ValidateTimeRange(r)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, err.Error(), err)
		return
	}

	// Days are bucketed in the caller's time zone (an IANA name such as
	// "America/New_York"). Missing or unknown zones fall back to UTC.
	loc, err := time.LoadLocation(r.URL.Query().Get("tz"))
	if err != nil {
		loc = time.UTC
	}

	streaksData := streaks.GenerateStreaksData(data, timeParams.Start, timeParams.End, loc)

	utils.RespondWithJSON(w, http.StatusOK, streaksData)
}

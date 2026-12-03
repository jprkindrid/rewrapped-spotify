package handlers

import (
	"net/http"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/onthisday"
	"github.com/jprkindrid/rewrapped-spotify/internal/utils"
)

type OnThisDayResponse struct {
	// The requested calendar day, "MM-DD".
	Day   string                `json:"day"`
	Years []onthisday.YearEntry `json:"years"`
}

// HandlerOnThisDay returns listening on one calendar day (?day=MM-DD) in
// every year, newest first. It covers all time, regardless of range. Days
// are read in ?tz (an IANA zone name); missing or unknown zones use UTC.
func (cfg *ApiConfig) HandlerOnThisDay(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	userID, ok := ctx.Value(constants.UserIDKey).(string)
	if !ok || userID == "" {
		utils.RespondWithError(w, http.StatusUnauthorized, "No user ID in session", nil)
		return
	}

	loc, err := time.LoadLocation(r.URL.Query().Get("tz"))
	if err != nil {
		loc = time.UTC
	}

	day := r.URL.Query().Get("day")
	if day == "" {
		day = time.Now().In(loc).Format("01-02")
	}
	month, dom, err := onthisday.ParseDay(day)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, err.Error(), err)
		return
	}

	data, status, err := cfg.loadUserData(ctx, userID)
	if err != nil {
		utils.RespondWithError(w, status, err.Error(), err)
		return
	}

	utils.RespondWithJSON(w, http.StatusOK, OnThisDayResponse{
		Day:   day,
		Years: onthisday.ForDay(data, month, dom, loc),
	})
}

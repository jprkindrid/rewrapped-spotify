package handlers

import (
	"net/http"

	"github.com/jprkindrid/rewrapped-spotify/internal/constants"
	"github.com/jprkindrid/rewrapped-spotify/internal/discovery"
	"github.com/jprkindrid/rewrapped-spotify/internal/utils"
)

type DiscoveryArtistResponse struct {
	Artist string                       `json:"artist"`
	Tracks []discovery.ArtistTrackEntry `json:"tracks"`
}

// HandlerDiscoveryArtist lists one artist's tracks in the order they were
// first played. It covers all time, regardless of range.
func (cfg *ApiConfig) HandlerDiscoveryArtist(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	userID, ok := ctx.Value(constants.UserIDKey).(string)
	if !ok || userID == "" {
		utils.RespondWithError(w, http.StatusUnauthorized, "No user ID in session", nil)
		return
	}

	name := r.URL.Query().Get("name")
	if name == "" {
		utils.RespondWithError(w, http.StatusBadRequest, "name is required", nil)
		return
	}

	data, status, err := cfg.loadUserData(ctx, userID)
	if err != nil {
		utils.RespondWithError(w, status, err.Error(), err)
		return
	}

	utils.RespondWithJSON(w, http.StatusOK, DiscoveryArtistResponse{
		Artist: name,
		Tracks: discovery.ArtistTracks(data, name),
	})
}

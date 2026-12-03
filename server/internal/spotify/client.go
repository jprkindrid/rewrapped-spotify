package spotify

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jprkindrid/rewrapped-spotify/internal/config"
)

type TokenResponse struct {
	AccessToken string `json:"access_token"`
	TokenType   string `json:"token_type"`
	ExpiresIn   int    `json:"expires_in"`
}

type CachedToken struct {
	AccessToken string    `json:"access_token"`
	ExpiresAt   time.Time `json:"expires_at"`
}

type SpotifyClient struct {
	clientID     string
	clientSecret string
	mu           sync.RWMutex
	appToken     *CachedToken
	HTTP         *http.Client
	// meta answers image and link lookups from a cache shared by all users.
	meta *metaResolver
	// Data requests sent to the Web API since startup, retries included,
	// and how many of those Spotify rate-limited. Logged with each request.
	requests    atomic.Int64
	rateLimited atomic.Int64
}

var (
	spotifyClient *SpotifyClient
)

func Init(cfg *config.Config) error {
	slog.Info("initializing spotify client")
	c := &SpotifyClient{
		clientID:     cfg.Spotify.ClientID,
		clientSecret: cfg.Spotify.Secret,
		HTTP:         &http.Client{Timeout: cfg.Time.HTTPClientTimeout},
	}
	c.meta = newMetaResolver(c.getSeveralTracksData, c.getSeveralArtistsData)
	spotifyClient = c

	return nil
}

func GetClient(cfg *config.Config) *SpotifyClient {
	if spotifyClient == nil {
		Init(cfg)
	}
	return spotifyClient
}

func (c *SpotifyClient) GetValidToken() (string, error) {
	c.mu.RLock()
	token := c.appToken
	c.mu.RUnlock()

	if token != nil && time.Now().Before(token.ExpiresAt.Add(-1*time.Minute)) {
		return token.AccessToken, nil
	}

	newToken, err := c.getAccessToken(c.clientID, c.clientSecret)
	if err != nil {
		log.Fatalf("Failed to get access token: %v", err)
		return "", err
	}

	if newToken.AccessToken == "" {
		return "", fmt.Errorf("received empty access token")
	}

	c.mu.Lock()
	c.appToken = newToken
	c.mu.Unlock()

	return newToken.AccessToken, nil
}

func (c *SpotifyClient) getAccessToken(clientID, clientSecret string) (*CachedToken, error) {
	data := url.Values{}
	data.Set("grant_type", "client_credentials")

	reader := bytes.NewBufferString(data.Encode())
	req, err := http.NewRequest("POST", "https://accounts.spotify.com/api/token", reader)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	authStr := clientID + ":" + clientSecret
	encodedAuthStr := base64.StdEncoding.EncodeToString([]byte(authStr))
	req.Header.Set("Authorization", "Basic "+encodedAuthStr)

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get token (status %d): %s", resp.StatusCode, body)
	}

	var tokenResponse TokenResponse
	err = json.Unmarshal(body, &tokenResponse)
	if err != nil {
		return nil, err
	}

	expiresAt := time.Now().Add(time.Duration(tokenResponse.ExpiresIn-60) * time.Second)
	cachedToken := CachedToken{
		AccessToken: tokenResponse.AccessToken,
		ExpiresAt:   expiresAt,
	}

	return &cachedToken, nil
}

// send makes one Web API request and logs it with the running total, so
// the log shows how often we actually reach Spotify.
func (c *SpotifyClient) send(req *http.Request) (*http.Response, error) {
	client := c.HTTP
	if client == nil {
		client = &http.Client{}
	}
	n := c.requests.Add(1)
	ids := 0
	if v := req.URL.Query().Get("ids"); v != "" {
		ids = strings.Count(v, ",") + 1
	}
	slog.Info("spotify request", "path", req.URL.Path, "ids", ids, "total", n)
	return client.Do(req)
}

func (c *SpotifyClient) doWithRetry(req *http.Request) (*http.Response, error) {
	resp, err := c.send(req)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode == http.StatusTooManyRequests {
		retryAfter := 5 * time.Second
		if v := resp.Header.Get("Retry-After"); v != "" {
			if secs, err := strconv.Atoi(v); err == nil {
				retryAfter = time.Duration(secs) * time.Second
			}
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()

		slog.Warn("spotify rate limited, retrying",
			"retryAfter", retryAfter,
			"rateLimitedTotal", c.rateLimited.Add(1),
			"body", string(body))
		time.Sleep(retryAfter)

		return c.send(req)
	}

	return resp, nil
}

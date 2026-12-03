/** "spotify:track:ID" → its open.spotify.com page, so a track can link to
 *  Spotify without asking the server. Anything else (local files have no
 *  URI) gives undefined. Mirrors getID in server/internal/spotify. */
export function spotifyUrl(uri: string): string | undefined {
    const [scheme, kind, id] = uri.split(":");
    if (scheme !== "spotify" || !kind || !id) return undefined;
    return `https://open.spotify.com/${kind}/${id}`;
}

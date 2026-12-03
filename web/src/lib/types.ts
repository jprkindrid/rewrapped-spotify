// Wire types: each mirrors a Go struct in server/internal. Field names match
// the JSON exactly, which is why some are PascalCase: summary.ScoredEntry and
// spotify.MetaInfo have no `json:"..."` tags, so Go uses the field names.

export type SortBy = "count" | "time";
export type Interval = "daily" | "monthly" | "yearly";
export type Entity = "artists" | "tracks";

/** summary.ScoredEntry (untagged) */
export interface ScoredEntry {
    Name: string;
    TrackName: string;
    ArtistName: string;
    TotalMs: number;
    Count: number;
    /** All time, not limited to the range. Only on summary list pages. */
    FirstListen?: string;
    /** Artists only: the track played at FirstListen. */
    FirstTrack?: string;
    URI: string;
}

/** handlers.SummaryResponse */
export interface SummaryResponse {
    offset_artists: number;
    offset_tracks: number;
    limit: number;
    total_artists_count: number;
    total_tracks_count: number;
    top_artists: ScoredEntry[] | null;
    top_tracks: ScoredEntry[] | null;
    total_time_listening: number;
}

/** spotify.MetaInfo (untagged); returned in the same order as the request. */
export interface MetaInfo {
    ItemURL: string;
    ImageURL: string;
}

/** search.RankedSearchEntry */
export interface RankedSearchEntry {
    name: string;
    trackName?: string;
    artistName?: string;
    firstListen: string;
    /** Artist searches only: the track playing at firstListen. */
    firstTrack?: string;
    totalMs: number;
    count: number;
    uri: string;
    rangeCount: number;
    rangeTotalMs: number;
    rangeRank: number;
    entity: "artist" | "track";
}

/** bump.ScoredEntry: only periods where the item was in the top 10 appear. */
export interface BumpEntry {
    uri: string;
    name: string;
    timeline: { period: string; rank: number }[];
}
export interface BumpResponse {
    top_artists: BumpEntry[];
    top_tracks: BumpEntry[];
}

/** Periods are "2024", "2024-3" or "2024-3-7" (no zero padding). */
export interface ListeningTimeEntry {
    period: string;
    totalMs: number;
}

/** One per UTC weekday-hour; timestamp is a real moment inside that bucket. */
export interface ClockEntry {
    timestamp: string;
    totalMs: number;
}

export interface DiscoveryEntry {
    name: string;
    firstListen: string; // YYYY-MM-DD
    /** The track playing at firstListen. */
    firstTrack: string;
    totalMs: number;
    count: number;
    /** One of the artist's tracks, used to look up their picture. */
    uri: string;
}

/** discovery.ArtistTrackEntry: one track by an artist, all time. */
export interface ArtistTrack {
    trackName: string;
    firstListen: string; // YYYY-MM-DD
    totalMs: number;
    count: number;
    uri: string;
}
export interface ArtistTracksResponse {
    artist: string;
    /** In the order they were first played. */
    tracks: ArtistTrack[] | null;
}

/** onthisday.YearEntry: listening on one calendar day of one year. */
export interface OnThisDayYear {
    year: number;
    totalMs: number;
    plays: number;
    first: {
        time: string; // local "15:04"
        trackName: string;
        artistName: string;
        uri: string;
    };
    /** Every artist and track played that day, most played first. */
    artists: ScoredEntry[];
    tracks: ScoredEntry[];
    /** Each artist's songs that day, most played first. */
    artistTracks: Record<string, string[]>;
}

/** handlers.OnThisDayResponse */
export interface OnThisDayResponse {
    day: string; // MM-DD
    years: OnThisDayYear[] | null;
}

export interface DiversityEntry {
    period: string;
    uniqueArtists: number;
    uniqueTracks: number;
}

export interface StreaksResponse {
    calendar: { day: string; value: number }[] | null;
    longestStreak: number;
    currentStreak: number;
    totalActiveDays: number;
}

/** auth.SessionClaims, decoded from the JWT payload. */
export interface SessionClaims {
    sub: string;
    exp: number;
    iat: number;
    display_name?: string;
    ver: number;
    guest?: boolean;
    has_password?: boolean;
    pwreset?: boolean;
}

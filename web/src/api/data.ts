/* The analytics endpoints, one function each. `caller` comes first so the
   same call works for an account, a guest, or demo mode.
   Use as `import * as dataApi from "@/api/data"`; the hooks in
   queries.ts are the usual way in. */
import { request, type Caller } from "@/api/request";
import type {
    ArtistTracksResponse,
    BumpResponse,
    ClockEntry,
    DiscoveryEntry,
    DiversityEntry,
    Entity,
    FocusResponse,
    Interval,
    ListeningTimeEntry,
    MetaInfo,
    OnThisDayResponse,
    Range,
    RankedSearchEntry,
    ScoredEntry,
    SearchEntity,
    SortBy,
    StreaksResponse,
    SummaryResponse,
} from "@/api/types";

export function summary(
    caller: Caller,
    range: Range,
    p: {
        sortBy: SortBy;
        limit: number;
        offsetArtists?: number;
        offsetTracks?: number;
    }
) {
    return request<SummaryResponse>("GET", "/api/summary", {
        caller,
        query: {
            ...range,
            sort_by: p.sortBy,
            limit: p.limit,
            offset_artists: p.offsetArtists,
            offset_tracks: p.offsetTracks,
        },
    });
}

export function images(caller: Caller, entity: Entity, entries: ScoredEntry[]) {
    return request<MetaInfo[] | null>("POST", "/api/summary/images", {
        caller,
        body: { entry_type: entity, entries },
    });
}

/** start and end are required by this endpoint. */
export function search(
    caller: Caller,
    range: Required<Range>,
    p: {
        query: string;
        entity: SearchEntity;
        sortBy: SortBy;
        limit?: number;
        /** Tracks only: match the title (default) or the artist name. */
        match?: "title" | "artist";
    }
) {
    return request<{ results: RankedSearchEntry[] | null }>(
        "POST",
        "/api/summary/search",
        {
            caller,
            query: {
                ...range,
                query: p.query,
                entity: p.entity,
                sort_by: p.sortBy,
                limit: p.limit,
                match: p.match,
            },
        }
    );
}

export function bump(
    caller: Caller,
    range: Range,
    interval: "monthly" | "yearly",
    sortBy: SortBy
) {
    return request<BumpResponse>("POST", "/api/bumpchart", {
        caller,
        query: { ...range, interval, sort_by: sortBy },
    });
}

export function listeningTime(
    caller: Caller,
    range: Range,
    interval: Interval
) {
    return request<{ listeningTime: ListeningTimeEntry[] | null }>(
        "POST",
        "/api/listeningtime",
        { caller, query: { ...range, interval } }
    );
}

export function clock(caller: Caller, range: Range) {
    return request<{ clock: ClockEntry[] | null }>(
        "POST",
        "/api/listeningclock",
        { caller, query: { ...range } }
    );
}

export function discovery(caller: Caller, range: Range, sortBy: SortBy) {
    return request<{ artists: DiscoveryEntry[] | null }>(
        "POST",
        "/api/discovery",
        { caller, query: { ...range, sort_by: sortBy } }
    );
}

/** Searches all time, regardless of range. */
export function discoverySearch(caller: Caller, query: string, sortBy: SortBy) {
    return request<{ artists: RankedSearchEntry[] | null }>(
        "POST",
        "/api/discovery/search",
        { caller, query: { query, sort_by: sortBy } }
    );
}

/** One artist's tracks in the order you found them, all time. */
export function discoveryArtist(caller: Caller, name: string) {
    return request<ArtistTracksResponse>("POST", "/api/discovery/artist", {
        caller,
        query: { name },
    });
}

export function diversity(caller: Caller, range: Range, interval: Interval) {
    return request<{ diversity: DiversityEntry[] | null }>(
        "POST",
        "/api/diversity",
        { caller, query: { ...range, interval } }
    );
}

/** Days are bucketed in `tz` (an IANA zone name, e.g.
 *  "America/New_York") so they match the user's own calendar. */
export function streaks(caller: Caller, range: Range, tz: string) {
    return request<StreaksResponse>("POST", "/api/streaks", {
        caller,
        query: { ...range, tz },
    });
}

/** Everything about one artist, or one of their tracks or albums.
 *  Days are bucketed in `tz` like streaks. */
export function focus(
    caller: Caller,
    range: Range,
    p: {
        artist: string;
        track?: string;
        album?: string;
        sortBy: SortBy;
        tz: string;
    }
) {
    return request<FocusResponse>("POST", "/api/focus", {
        caller,
        query: {
            ...range,
            artist: p.artist,
            track: p.track,
            album: p.album,
            sort_by: p.sortBy,
            tz: p.tz,
        },
    });
}

/** One calendar day ("MM-DD") in every year, newest first. All time;
 *  days are read in `tz` like streaks. */
export function onThisDay(caller: Caller, day: string, tz: string) {
    return request<OnThisDayResponse>("POST", "/api/onthisday", {
        caller,
        query: { day, tz },
    });
}

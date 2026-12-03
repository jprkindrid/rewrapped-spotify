import type {
    ArtistTracksResponse,
    BumpResponse,
    ClockEntry,
    DiscoveryEntry,
    DiversityEntry,
    Entity,
    FocusResponse,
    SearchEntity,
    Interval,
    ListeningTimeEntry,
    MetaInfo,
    OnThisDayResponse,
    RankedSearchEntry,
    ScoredEntry,
    SortBy,
    StreaksResponse,
    SummaryResponse,
} from "./types";

const API_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
export const DEMO_KEY: string = import.meta.env.VITE_DEMO_KEY ?? "";

/** Every non-2xx response becomes one of these, carrying the server's
 *  `{"error": "..."}` message (see utils.RespondWithError in Go). */
export class ApiError extends Error {
    readonly status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

/** Who we're asking as. Demo mode hits /api/demo/* with the demo key
 *  instead of a session token. */
export type Caller = { kind: "user"; token: string } | { kind: "demo" };

type Query = Record<string, string | number | undefined>;

async function request<T>(
    method: string,
    path: string,
    opts: { caller?: Caller; query?: Query; body?: unknown } = {}
): Promise<T> {
    const { caller, query, body } = opts;

    let url = API_URL + path;
    if (caller?.kind === "demo") url = url.replace("/api/", "/api/demo/");

    if (query) {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(query)) {
            if (v !== undefined && v !== "") qs.set(k, String(v));
        }
        if (qs.size) url += "?" + qs.toString();
    }

    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (caller?.kind === "user")
        headers.Authorization = `Bearer ${caller.token}`;
    if (caller?.kind === "demo") headers["X-Demo-Key"] = DEMO_KEY;

    let res: Response;
    try {
        res = await fetch(url, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, "Couldn't reach the server. Is it running?");
    }

    const text = await res.text();
    const data = text ? safeJson(text) : null;

    if (!res.ok) {
        const msg =
            (data && typeof data === "object" && "error" in data
                ? String(data.error)
                : null) ?? `Request failed (${res.status})`;
        throw new ApiError(res.status, msg);
    }
    return data as T;
}

function safeJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/* ---------------------------------------------------------------- auth -- */

type TokenResponse = { token: string };
type MessageResponse = { message: string };

export const authApi = {
    config: () => request<{ email_enabled: boolean }>("GET", "/auth/config"),
    login: (email: string, password: string) =>
        request<TokenResponse>("POST", "/auth/login", {
            body: { email, password },
        }),
    register: (email: string, password: string, display_name: string) =>
        request<TokenResponse>("POST", "/auth/register", {
            body: { email, password, display_name },
        }),
    guest: () => request<TokenResponse>("POST", "/auth/guest"),
    emailLink: (email: string, purpose: "login" | "reset") =>
        request<MessageResponse>("POST", "/auth/email-link", {
            body: { email, purpose },
        }),
    verify: (token: string) =>
        request<{ token: string; purpose: "login" | "reset" | "claim" }>(
            "POST",
            "/auth/verify",
            { body: { token } }
        ),
    refresh: (token: string) =>
        request<TokenResponse>("POST", "/auth/refresh", {
            caller: { kind: "user", token },
        }),
};

/* ------------------------------------------------------------- account -- */

export function accountApi(token: string) {
    const caller: Caller = { kind: "user", token };
    return {
        /** Password given → immediate (token back). Empty → emails a link. */
        claim: (email: string, password: string, display_name: string) =>
            request<Partial<TokenResponse & MessageResponse>>(
                "POST",
                "/api/account/claim",
                { caller, body: { email, password, display_name } }
            ),
        updateEmail: (new_email: string, password: string) =>
            request<TokenResponse>("PUT", "/api/account/email", {
                caller,
                body: { new_email, password },
            }),
        updatePassword: (current_password: string, new_password: string) =>
            request<TokenResponse>("PUT", "/api/account/password", {
                caller,
                body: { current_password, new_password },
            }),
        updateDisplayName: (display_name: string) =>
            request<TokenResponse>("PUT", "/api/account/display-name", {
                caller,
                body: { display_name },
            }),
        deleteEverything: () =>
            request<MessageResponse>("DELETE", "/api/delete", { caller }),
    };
}

/** Upload uses XMLHttpRequest rather than fetch because fetch can't report
 *  upload progress yet. Resolves once the server has parsed and stored it. */
export function uploadFiles(
    token: string,
    files: File[],
    onProgress: (fraction: number) => void
): Promise<void> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        for (const f of files) form.append("files", f); // constants.FileFormHeader

        const xhr = new XMLHttpRequest();
        xhr.open("POST", API_URL + "/api/upload");
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress(e.loaded / e.total);
        };
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) return resolve();
            const data = safeJson(xhr.responseText) as {
                error?: string;
            } | null;
            reject(new ApiError(xhr.status, data?.error ?? "Upload failed"));
        };
        xhr.onerror = () =>
            reject(
                new ApiError(0, "Couldn't reach the server. Is it running?")
            );
        xhr.send(form);
    });
}

/* ----------------------------------------------------------- analytics -- */

/** The time window every analytics call is scoped to (RFC3339 strings). */
export interface Range {
    start?: string;
    end?: string;
}

export function dataApi(caller: Caller) {
    return {
        summary: (
            range: Range,
            p: {
                sortBy: SortBy;
                limit: number;
                offsetArtists?: number;
                offsetTracks?: number;
            }
        ) =>
            request<SummaryResponse>("GET", "/api/summary", {
                caller,
                query: {
                    ...range,
                    sort_by: p.sortBy,
                    limit: p.limit,
                    offset_artists: p.offsetArtists,
                    offset_tracks: p.offsetTracks,
                },
            }),

        images: (entity: Entity, entries: ScoredEntry[]) =>
            request<MetaInfo[] | null>("POST", "/api/summary/images", {
                caller,
                body: { entry_type: entity, entries },
            }),

        /** start and end are required by this endpoint. */
        search: (
            range: Required<Range>,
            p: {
                query: string;
                entity: SearchEntity;
                sortBy: SortBy;
                limit?: number;
                /** Tracks only: match the title (default) or the artist name. */
                match?: "title" | "artist";
            }
        ) =>
            request<{ results: RankedSearchEntry[] | null }>(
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
            ),

        bump: (range: Range, interval: "monthly" | "yearly", sortBy: SortBy) =>
            request<BumpResponse>("POST", "/api/bumpchart", {
                caller,
                query: { ...range, interval, sort_by: sortBy },
            }),

        listeningTime: (range: Range, interval: Interval) =>
            request<{ listeningTime: ListeningTimeEntry[] | null }>(
                "POST",
                "/api/listeningtime",
                { caller, query: { ...range, interval } }
            ),

        clock: (range: Range) =>
            request<{ clock: ClockEntry[] | null }>(
                "POST",
                "/api/listeningclock",
                {
                    caller,
                    query: { ...range },
                }
            ),

        discovery: (range: Range, sortBy: SortBy) =>
            request<{ artists: DiscoveryEntry[] | null }>(
                "POST",
                "/api/discovery",
                {
                    caller,
                    query: { ...range, sort_by: sortBy },
                }
            ),

        /** Searches all time, regardless of range. */
        discoverySearch: (query: string, sortBy: SortBy) =>
            request<{ artists: RankedSearchEntry[] | null }>(
                "POST",
                "/api/discovery/search",
                { caller, query: { query, sort_by: sortBy } }
            ),

        /** One artist's tracks in the order you found them, all time. */
        discoveryArtist: (name: string) =>
            request<ArtistTracksResponse>("POST", "/api/discovery/artist", {
                caller,
                query: { name },
            }),

        diversity: (range: Range, interval: Interval) =>
            request<{ diversity: DiversityEntry[] | null }>(
                "POST",
                "/api/diversity",
                {
                    caller,
                    query: { ...range, interval },
                }
            ),

        /** Days are bucketed in `tz` (an IANA zone name, e.g.
         *  "America/New_York") so they match the user's own calendar. */
        streaks: (range: Range, tz: string) =>
            request<StreaksResponse>("POST", "/api/streaks", {
                caller,
                query: { ...range, tz },
            }),

        /** Everything about one artist, or one of their tracks or albums.
         *  Days are bucketed in `tz` like streaks. */
        focus: (
            range: Range,
            p: {
                artist: string;
                track?: string;
                album?: string;
                sortBy: SortBy;
                tz: string;
            }
        ) =>
            request<FocusResponse>("POST", "/api/focus", {
                caller,
                query: {
                    ...range,
                    artist: p.artist,
                    track: p.track,
                    album: p.album,
                    sort_by: p.sortBy,
                    tz: p.tz,
                },
            }),

        /** One calendar day ("MM-DD") in every year, newest first. All time;
         *  days are read in `tz` like streaks. */
        onThisDay: (day: string, tz: string) =>
            request<OnThisDayResponse>("POST", "/api/onthisday", {
                caller,
                query: { day, tz },
            }),
    };
}

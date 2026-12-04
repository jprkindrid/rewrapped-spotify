import {
    keepPreviousData,
    useInfiniteQuery,
    useQuery,
} from "@tanstack/react-query";

import * as dataApi from "@/api/data";
import { fullRange, useScope } from "@/state/scope";
import { useCaller } from "@/state/session";
import type {
    Range,
    Entity,
    Interval,
    ScoredEntry,
    SearchEntity,
    SortBy,
    StreaksResponse,
} from "@/api/types";

/* How this file is organised: each hook builds a stable query key from
   everything that changes the answer (who's asking, the range, the options),
   so TanStack Query can cache, dedupe and refetch correctly. The listening
   history never changes between uploads, so results stay fresh for a while. */

const STALE = 10 * 60 * 1000;

function useApi() {
    const caller = useCaller();
    return { caller, who: caller.kind };
}

/** Headline numbers + the top few of each. */
export function useSummary(limit = 5) {
    const { caller, who } = useApi();
    const { range, sortBy } = useScope();
    return useQuery({
        queryKey: [who, "summary", range, sortBy, limit],
        queryFn: () => dataApi.summary(caller, range, { sortBy, limit }),
        staleTime: STALE,
        placeholderData: keepPreviousData,
    });
}

/** Paged top list for one entity; fetchNextPage() loads the next page. */
export function useTopList(entity: Entity, pageSize = 25) {
    const { caller, who } = useApi();
    const { range, sortBy } = useScope();
    return useInfiniteQuery({
        queryKey: [who, "top", entity, range, sortBy, pageSize],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const res = await dataApi.summary(caller, range, {
                sortBy,
                limit: pageSize,
                offsetArtists: entity === "artists" ? pageParam : 0,
                offsetTracks: entity === "tracks" ? pageParam : 0,
            });
            const items =
                (entity === "artists" ? res.top_artists : res.top_tracks) ?? [];
            const total =
                entity === "artists"
                    ? res.total_artists_count
                    : res.total_tracks_count;
            return { items, offset: pageParam, total };
        },
        getNextPageParam: (last) => {
            const next = last.offset + pageSize;
            return next < last.total ? next : undefined;
        },
        staleTime: STALE,
    });
}

/** Artwork + Spotify links for a batch of entries, in the same order. */
export function useArtwork(entity: Entity, entries: ScoredEntry[]) {
    const { caller, who } = useApi();
    const uris = entries.map((e) => e.URI + "|" + e.Name);
    return useQuery({
        queryKey: [who, "art", entity, uris],
        queryFn: () => dataApi.images(caller, entity, entries),
        enabled: entries.length > 0,
        staleTime: Infinity,
        retry: 1,
        select: (meta) => meta ?? [],
    });
}

/** Years with any listening, all-time: drives the year chips. */
export function useDataSpan() {
    const { caller, who } = useApi();
    return useQuery({
        queryKey: [who, "span"],
        queryFn: () => dataApi.listeningTime(caller, {}, "yearly"),
        staleTime: Infinity,
        select: (r) => {
            const years = (r.listeningTime ?? []).map((e) => ({
                year: Number(e.period),
                totalMs: e.totalMs,
            }));
            return {
                years,
                first: years[0]?.year,
                last: years[years.length - 1]?.year,
            };
        },
    });
}

export function useListeningTime(interval: Interval, rangeOverride?: Range) {
    const { caller, who } = useApi();
    const { range: scoped } = useScope();
    const range = rangeOverride ?? scoped;
    return useQuery({
        queryKey: [who, "time", range, interval],
        queryFn: () => dataApi.listeningTime(caller, range, interval),
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.listeningTime ?? [],
    });
}

export function useDiversity(interval: Interval) {
    const { caller, who } = useApi();
    const { range } = useScope();
    return useQuery({
        queryKey: [who, "diversity", range, interval],
        queryFn: () => dataApi.diversity(caller, range, interval),
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.diversity ?? [],
    });
}

export function useBump(interval: "monthly" | "yearly") {
    const { caller, who } = useApi();
    const { range, sortBy } = useScope();
    return useQuery({
        queryKey: [who, "bump", range, interval, sortBy],
        queryFn: () => dataApi.bump(caller, range, interval, sortBy),
        staleTime: STALE,
        placeholderData: keepPreviousData,
    });
}

export function useClock() {
    const { caller, who } = useApi();
    const { range } = useScope();
    return useQuery({
        queryKey: [who, "clock", range],
        queryFn: () => dataApi.clock(caller, range),
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.clock ?? [],
    });
}

export function useStreaks() {
    const { caller, who } = useApi();
    const { range } = useScope();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return useQuery({
        queryKey: [who, "streaks", range, tz],
        queryFn: () => dataApi.streaks(caller, range, tz),
        staleTime: STALE,
        placeholderData: keepPreviousData,
    });
}

/** Listening on one calendar day ("MM-DD") across all years. Ignores the
 *  scope: the point is to compare years. */
export function useOnThisDay(day: string) {
    const { caller, who } = useApi();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return useQuery({
        queryKey: [who, "onthisday", day, tz],
        queryFn: () => dataApi.onThisDay(caller, day, tz),
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.years ?? [],
    });
}

/** "MM-DD" days with any listening, in any year. Reuses the streaks
 *  endpoint over all time. */
export function useListenedDays() {
    const { caller, who } = useApi();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return useQuery({
        queryKey: [who, "streaks", {}, tz],
        queryFn: () => dataApi.streaks(caller, {}, tz),
        staleTime: STALE,
        select: toMonthDays,
    });
}
// Module-level so TanStack Query sees a stable `select` and caches it.
const toMonthDays = (r: StreaksResponse) =>
    new Set((r.calendar ?? []).map((c) => c.day.slice(5)));

export function useDiscovery() {
    const { caller, who } = useApi();
    const { range, sortBy } = useScope();
    return useQuery({
        queryKey: [who, "discovery", range, sortBy],
        queryFn: () => dataApi.discovery(caller, range, sortBy),
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.artists ?? [],
    });
}

export function useArtistLookup(query: string, sortBy: SortBy) {
    const { caller, who } = useApi();
    return useQuery({
        queryKey: [who, "artist-lookup", query, sortBy],
        queryFn: () => dataApi.discoverySearch(caller, query, sortBy),
        enabled: query.length >= 2,
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.artists ?? [],
    });
}

/** One artist's tracks in the order you found them. All time, so the
 *  key leaves out the range. */
export function useArtistTracks(name: string | undefined) {
    const { caller, who } = useApi();
    return useQuery({
        queryKey: [who, "artist-tracks", name],
        queryFn: () => dataApi.discoveryArtist(caller, name!),
        enabled: !!name,
        staleTime: STALE,
        select: (r) => r.tracks ?? [],
    });
}

/** The focus page for one artist, or one of their tracks or albums. */
export function useFocus(target: {
    artist: string;
    track?: string;
    album?: string;
}) {
    const { artist, track, album } = target;
    const { caller, who } = useApi();
    const { range, sortBy } = useScope();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return useQuery({
        queryKey: [who, "focus", artist, track, album, range, sortBy, tz],
        queryFn: () =>
            dataApi.focus(caller, range, { artist, track, album, sortBy, tz }),
        staleTime: STALE,
        placeholderData: keepPreviousData,
    });
}

/** Ranked search inside the current scope (rank shown is the scope rank). */
export function useRankedSearch(
    query: string,
    entity: SearchEntity,
    match: "title" | "artist" = "title"
) {
    const { caller, who } = useApi();
    const { scope, sortBy } = useScope();
    const range = fullRange(scope);
    return useQuery({
        queryKey: [who, "search", entity, match, query, range, sortBy],
        queryFn: () =>
            dataApi.search(caller, range, {
                query,
                entity,
                sortBy,
                limit: 25,
                match,
            }),
        enabled: query.length >= 2,
        staleTime: STALE,
        placeholderData: keepPreviousData,
        select: (r) => r.results ?? [],
    });
}

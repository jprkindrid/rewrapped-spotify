import { useNavigate, useSearch } from "@tanstack/react-router";

import type { Range } from "./api";
import { fmtDay, isoDay, parseDay } from "./format";
import type { SortBy } from "./types";

/** The URL search params shared by every page under /you. */
export interface ScopeSearch {
    /** YYYY-MM-DD, inclusive. Missing = since the beginning. */
    from?: string;
    /** YYYY-MM-DD, inclusive. Missing = until now. */
    to?: string;
    /** Rank by number of plays or by time listened. */
    by?: SortBy;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Router hook: turns untrusted URL params into a clean ScopeSearch. */
export function validateScope(raw: Record<string, unknown>): ScopeSearch {
    const out: ScopeSearch = {};
    if (typeof raw.from === "string" && DAY.test(raw.from)) out.from = raw.from;
    if (typeof raw.to === "string" && DAY.test(raw.to)) out.to = raw.to;
    if (out.from && out.to && out.from > out.to) delete out.from;
    if (raw.by === "time") out.by = "time";
    return out;
}

/** Local day bounds → the RFC3339 range the API expects. */
export function scopeRange(s: ScopeSearch): Range {
    const range: Range = {};
    if (s.from) range.start = parseDay(s.from).toISOString();
    if (s.to) {
        const end = parseDay(s.to);
        end.setHours(23, 59, 59, 999);
        range.end = end.toISOString();
    }
    return range;
}

/** Some endpoints require both ends; Spotify launched in 2006. */
export function fullRange(s: ScopeSearch): Required<Range> {
    const r = scopeRange(s);
    // Must be stable across renders: it ends up in a query key, and a key
    // that changes every millisecond would refetch forever.
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return {
        start: r.start ?? new Date(2006, 0, 1).toISOString(),
        end: r.end ?? endOfToday.toISOString(),
    };
}

export function yearScope(year: number): ScopeSearch {
    return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function lastDaysScope(days: number): ScopeSearch {
    const from = new Date();
    from.setDate(from.getDate() - days + 1);
    return { from: isoDay(from) };
}

/** Which whole calendar year the scope is, if any. */
export function scopeYear(s: ScopeSearch): number | null {
    if (!s.from || !s.to) return null;
    const y = s.from.slice(0, 4);
    return s.from === `${y}-01-01` && s.to === `${y}-12-31` ? Number(y) : null;
}

export function scopeLabel(s: ScopeSearch): string {
    const year = scopeYear(s);
    if (year) return String(year);
    if (!s.from && !s.to) return "All time";
    if (s.from && !s.to) return `Since ${fmtDay(parseDay(s.from))}`;
    if (!s.from && s.to) return `Until ${fmtDay(parseDay(s.to))}`;
    return `${fmtDay(parseDay(s.from!))} – ${fmtDay(parseDay(s.to!))}`;
}

/** The scope as a phrase that sits mid-sentence ("your top artists
 *  during 2025"). Covers presets and custom ranges alike; null for all
 *  time, where the sentence needs no qualifier. */
export function scopePhrase(s: ScopeSearch): string | null {
    const year = scopeYear(s);
    if (year) return `during ${year}`;
    const day = (d: string) => fmtDay(parseDay(d));
    if (s.from && s.to) {
        return s.from === s.to
            ? `on ${day(s.from)}`
            : `from ${day(s.from)} to ${day(s.to)}`;
    }
    if (s.from) return `since ${day(s.from)}`;
    if (s.to) return `up to ${day(s.to)}`;
    return null;
}

/** Days covered, used to pick sensible chart intervals. */
export function scopeDays(s: ScopeSearch, firstYear?: number): number {
    const start = s.from
        ? parseDay(s.from)
        : new Date(firstYear ?? new Date().getFullYear() - 5, 0, 1);
    const end = s.to ? parseDay(s.to) : new Date();
    return Math.max(1, (end.getTime() - start.getTime()) / 86_400_000);
}

export function useScope() {
    const search = useSearch({ from: "/you" });
    const navigate = useNavigate();
    const setScope = (next: Partial<ScopeSearch>, replaceAll = false) =>
        navigate({
            to: ".",
            // The page re-renders in place; don't jump to the top.
            resetScroll: false,
            search: (prev: ScopeSearch) => {
                // replaceAll swaps the whole range (a preset replaces both
                // ends), but keeps the sort and the page's own params, such
                // as the focused artist or the Top tab.
                const base: ScopeSearch = replaceAll
                    ? { ...prev, from: undefined, to: undefined }
                    : { ...prev };
                const merged = { ...base, ...next };
                // Keep the URL tidy: no empty or default values.
                if (!merged.from) delete merged.from;
                if (!merged.to) delete merged.to;
                if (merged.by !== "time") delete merged.by;
                return merged;
            },
        });
    return {
        scope: search,
        sortBy: (search.by ?? "count") as SortBy,
        range: scopeRange(search),
        setScope,
    };
}

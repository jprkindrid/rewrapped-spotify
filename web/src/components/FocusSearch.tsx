import { useRef, useState } from "react";
import { Search, X } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { FocusLink } from "@/components/FocusLink";
import { Spinner } from "@/components/ui";
import { fmtNumber, plural } from "@/lib/format";
import { useArtwork, useRankedSearch } from "@/api/queries";
import type { RankedSearchEntry } from "@/api/types";
import { useDebounced } from "@/lib/useDebounced";

const PER_GROUP = 5;

/** Jump to another artist, track or album without leaving the focus page.
 *  Searches all three at once; ranks shown are for the current range. The results float
 *  under the input and close on Esc, on picking one, or when focus leaves. */
export function FocusSearch() {
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const q = useDebounced(query.trim());
    const rootRef = useRef<HTMLDivElement>(null);

    const artists = useRankedSearch(q, "artists");
    const tracks = useRankedSearch(q, "tracks");
    const albums = useRankedSearch(q, "albums");
    const a = (artists.data ?? []).slice(0, PER_GROUP);
    const t = (tracks.data ?? []).slice(0, PER_GROUP);
    const al = foldAlbums(albums.data ?? []).slice(0, PER_GROUP);
    const pending =
        artists.isFetching || tracks.isFetching || albums.isFetching;
    const none = !a.length && !t.length && !al.length;
    const show = open && q.length >= 2;

    const done = () => {
        setQuery("");
        setOpen(false);
    };

    return (
        <div
            ref={rootRef}
            className="relative"
            onBlur={(e) => {
                // Close only when focus leaves the whole widget, so tabbing
                // from the input into the results keeps them open.
                if (!rootRef.current?.contains(e.relatedTarget as Node))
                    setOpen(false);
            }}
            onKeyDown={(e) => {
                if (e.key === "Escape") done();
            }}
        >
            <Search
                className="text-ink-3 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
                aria-hidden
            />
            <input
                type="search"
                enterKeyHint="search"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                placeholder="Jump to another artist, track or album"
                aria-label="Search artists, tracks and albums"
                aria-expanded={show}
                aria-controls="focus-search-results"
                className="bg-surface text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-12 w-full rounded-lg pr-12 pl-11 ring-1 outline-none focus:ring-2 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
                <button
                    type="button"
                    onClick={done}
                    className="text-ink-3 hover:bg-raised hover:text-ink absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-md sm:right-3 sm:size-7"
                    aria-label="Clear search"
                >
                    <X className="size-4" aria-hidden />
                </button>
            )}

            {show && (
                <div
                    id="focus-search-results"
                    className="bg-surface ring-line absolute inset-x-0 top-full z-30 mt-2 max-h-[70dvh] overflow-y-auto rounded-xl p-2 shadow-2xl ring-1"
                >
                    {pending && none ? (
                        <div className="grid place-items-center py-6">
                            <Spinner label="Searching" />
                        </div>
                    ) : none ? (
                        <p className="text-ink-3 px-3 py-4 text-sm">
                            Nothing matching “{q}”.
                        </p>
                    ) : (
                        <>
                            <Group
                                title="Artists"
                                kind="artist"
                                items={a}
                                onPick={done}
                            />
                            <Group
                                title="Tracks"
                                kind="track"
                                items={t}
                                onPick={done}
                            />
                            <Group
                                title="Albums"
                                kind="album"
                                items={al}
                                onPick={done}
                            />
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

/** Album results come one per album and artist, so a compilation would
 *  fill the list. Fold rows sharing a name into the first (best ranked),
 *  counting the rest; the focus page works out who is really on it. */
function foldAlbums(rows: RankedSearchEntry[]) {
    const byName = new Map<string, RankedSearchEntry & { others: number }>();
    for (const r of rows) {
        const seen = byName.get(r.name);
        if (seen) seen.others++;
        else byName.set(r.name, { ...r, others: 0 });
    }
    return [...byName.values()];
}

function Group({
    title,
    kind,
    items,
    onPick,
}: {
    title: string;
    kind: "artist" | "track" | "album";
    items: (RankedSearchEntry & { others?: number })[];
    onPick: () => void;
}) {
    // The image endpoint takes summary-shaped entries keyed by URI.
    const art = useArtwork(
        kind === "artist" ? "artists" : "tracks",
        items.map((r) => ({
            Name: r.name,
            TrackName: r.trackName ?? "",
            ArtistName: r.artistName ?? r.name,
            TotalMs: r.totalMs,
            Count: r.count,
            URI: r.uri,
        }))
    );
    if (!items.length) return null;

    return (
        <section aria-label={title} className="py-1">
            <h3 className="text-ink-3 px-3 py-1 text-xs font-semibold">
                {title}
            </h3>
            <ul>
                {items.map((r, i) => {
                    const artist =
                        kind === "artist" ? r.name : (r.artistName ?? "");
                    const track =
                        kind === "track" ? r.trackName || r.name : undefined;
                    const album = kind === "album" ? r.name : undefined;
                    const title = track ?? album ?? artist;
                    const byline =
                        kind === "artist"
                            ? undefined
                            : r.others
                              ? `${artist} and ${plural(r.others, "other")}`
                              : artist;
                    return (
                        <li key={r.uri + r.name}>
                            <FocusLink
                                artist={artist}
                                track={track}
                                album={album}
                                onClick={onPick}
                                className="hover:bg-raised focus-visible:bg-raised flex items-center gap-3 rounded-lg px-3 py-2"
                            >
                                <Artwork
                                    src={art.data?.[i]?.ImageURL}
                                    kind={
                                        kind === "artist" ? "artist" : "track"
                                    }
                                    className="size-10 shrink-0"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium">
                                        {title}
                                    </span>
                                    {byline && (
                                        <span className="text-ink-2 block truncate text-sm">
                                            {byline}
                                        </span>
                                    )}
                                </span>
                                <span className="tnum text-ink-3 shrink-0 text-right text-xs">
                                    {r.rangeRank > 0
                                        ? `#${fmtNumber(r.rangeRank)}`
                                        : "not in range"}
                                    <br />
                                    {plural(r.count, "play")}
                                </span>
                            </FocusLink>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

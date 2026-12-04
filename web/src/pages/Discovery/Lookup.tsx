import { useState } from "react";
import { Search } from "lucide-react";
import { Artwork } from "@/components/Artwork";
import { SelectRow } from "@/components/DetailRow";
import { QueryState } from "@/components/QueryState";
import { Card } from "@/components/ui";
import { fmtDay, fmtDuration, parseDay, plural } from "@/lib/format";
import { useArtistLookup, useArtwork } from "@/api/queries";
import { useScope } from "@/state/scope";
import { useDebounced } from "@/lib/useDebounced";

export function Lookup({
    selected,
    onSelect,
}: {
    selected?: string;
    onSelect: (name: string) => void;
}) {
    const { sortBy } = useScope();
    const [query, setQuery] = useState("");
    const q = useDebounced(query.trim());
    const res = useArtistLookup(q, sortBy);
    const list = res.data ?? [];
    // The image endpoint takes summary-shaped entries keyed by URI.
    const art = useArtwork(
        "artists",
        list.map((a) => ({
            Name: a.name,
            TrackName: "",
            ArtistName: a.name,
            TotalMs: a.totalMs,
            Count: a.count,
            URI: a.uri,
        }))
    );

    return (
        <Card>
            <h2 className="text-lg font-semibold tracking-tight">
                When did I find…
            </h2>
            <p className="text-ink-3 mt-1 text-sm">
                Any artist, across your whole history.
            </p>
            <div className="relative mt-4">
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
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Artist name"
                    aria-label="Search artists"
                    className="bg-page text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-11 w-full rounded-lg pr-4 pl-10 ring-1 outline-none focus:ring-2"
                />
            </div>
            {q.length >= 2 && (
                <div className="mt-4">
                    <QueryState
                        isPending={res.isPending}
                        error={res.error}
                        isEmpty={!list.length}
                        emptyText={`No artists matching “${q}”.`}
                        skeleton={<div className="skeleton h-24" />}
                    >
                        <ul className="divide-line -mx-2 flex flex-col divide-y">
                            {list.map((a, i) => (
                                <SelectRow
                                    key={a.name}
                                    className="flex items-center gap-3 rounded-lg px-2 py-3 sm:gap-4"
                                    label={`Show tracks by ${a.name}`}
                                    selected={a.name === selected}
                                    onSelect={() => onSelect(a.name)}
                                >
                                    <Artwork
                                        src={art.data?.[i]?.ImageURL}
                                        kind="artist"
                                        className="size-12 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold">
                                            {a.name}
                                        </p>
                                        <p className="text-ink-2 truncate text-sm">
                                            First heard{" "}
                                            {fmtDay(parseDay(a.firstListen))}
                                        </p>
                                        {a.firstTrack && (
                                            <p className="text-ink-3 truncate text-xs">
                                                {a.firstTrack}
                                            </p>
                                        )}
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className="tnum text-sm font-semibold">
                                            {plural(a.count, "play")}
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </SelectRow>
                            ))}
                        </ul>
                    </QueryState>
                </div>
            )}
        </Card>
    );
}

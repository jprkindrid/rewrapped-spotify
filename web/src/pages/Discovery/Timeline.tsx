import { Artwork } from "@/components/Artwork";
import { SelectRow } from "@/components/DetailRow";
import { cx } from "@/lib/cx";
import {
    fmtDuration,
    fmtMonthDay,
    fmtMonthYear,
    parseDay,
    plural,
} from "@/lib/format";
import { useArtwork } from "@/api/queries";
import { scopePhrase, useScope } from "@/state/scope";
import type { DiscoveryEntry } from "@/api/types";

/** Your top artists in the scope, grouped by the year you first played
 *  them (which may be before the scope). The year stays pinned beside its
 *  artists while you scroll; each bar compares an artist's listening in
 *  the scope against the most-played one. */
export function Timeline({
    artists,
    selected,
    onSelect,
}: {
    artists: DiscoveryEntry[];
    selected?: string;
    onSelect: (name: string) => void;
}) {
    const { scope, sortBy } = useScope();
    const scopePeriod = scopePhrase(scope);
    const value = (a: DiscoveryEntry) =>
        sortBy === "time" ? a.totalMs : a.count;

    const byDate = [...artists].sort((a, b) =>
        a.firstListen.localeCompare(b.firstListen)
    );
    // One image request for the whole list; results come back in order.
    const art = useArtwork(
        "artists",
        byDate.map((a) => ({
            Name: a.name,
            TrackName: "",
            ArtistName: a.name,
            TotalMs: a.totalMs,
            Count: a.count,
            URI: a.uri,
        }))
    );
    const artOf = new Map(byDate.map((a, i) => [a.name, art.data?.[i]]));
    const top = artists.reduce((m, a) => (value(a) > value(m) ? a : m));
    const max = value(top);

    const years = new Map<string, DiscoveryEntry[]>();
    for (const a of byDate) {
        const y = a.firstListen.slice(0, 4);
        years.set(y, [...(years.get(y) ?? []), a]);
    }

    const first = byDate[0];
    const newest = byDate[byDate.length - 1];
    const monthYear = (d: string) => fmtMonthYear(parseDay(d));

    return (
        <div>
            <header className="mb-6">
                <h2 className="text-lg font-semibold tracking-tight">
                    Your top {artists.length} artists
                    {scopePeriod && (
                        <>
                            {" "}
                            <span className="text-accent">{scopePeriod}</span>
                        </>
                    )}
                    , in the order you found them
                </h2>
                <p className="text-ink-3 mt-1 text-sm">
                    You’ve had {first.name} the longest, since{" "}
                    {monthYear(first.firstListen)}. Newest is {newest.name},
                    from {monthYear(newest.firstListen)}.
                </p>
            </header>

            <div className="flex flex-col">
                {[...years].map(([year, list]) => (
                    <section
                        key={year}
                        aria-label={`Found in ${year}`}
                        className="border-line grid grid-cols-1 gap-x-6 gap-y-2 border-t py-5 first:border-t-0 first:pt-0 sm:grid-cols-[6rem_minmax(0,1fr)]"
                    >
                        <div className="sm:sticky sm:top-28 sm:self-start">
                            <p className="display tnum text-4xl">{year}</p>
                            <p className="text-ink-3 mt-1 text-sm">
                                {plural(list.length, "artist")}
                            </p>
                        </div>
                        <ol className="flex flex-col gap-1">
                            {list.map((a) => (
                                <SelectRow
                                    key={a.name}
                                    className="grid grid-cols-[3rem_auto_1fr_auto] items-center gap-x-3 rounded-lg px-2 py-2 sm:grid-cols-[3.5rem_auto_1fr_auto] sm:gap-x-4"
                                    label={`Show tracks by ${a.name}`}
                                    selected={a.name === selected}
                                    onSelect={() => onSelect(a.name)}
                                >
                                    <span className="tnum text-ink-3 text-sm">
                                        {fmtMonthDay(parseDay(a.firstListen))}
                                    </span>
                                    <Artwork
                                        src={artOf.get(a.name)?.ImageURL}
                                        kind="artist"
                                        className="size-10"
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">
                                            {a.name}
                                        </p>
                                        {a.firstTrack && (
                                            <p className="text-ink-3 truncate text-xs">
                                                {a.firstTrack}
                                            </p>
                                        )}
                                        <div
                                            className="bg-raised mt-2 h-1 overflow-hidden rounded-full"
                                            aria-hidden
                                        >
                                            <div
                                                className={cx(
                                                    "h-full rounded-full",
                                                    a === top
                                                        ? "bg-accent"
                                                        : "bg-axis"
                                                )}
                                                style={{
                                                    width: `${Math.max(2, (value(a) / (max || 1)) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="tnum text-sm font-semibold">
                                            {sortBy === "time"
                                                ? fmtDuration(a.totalMs)
                                                : plural(a.count, "play")}
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {sortBy === "time"
                                                ? plural(a.count, "play")
                                                : fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </SelectRow>
                            ))}
                        </ol>
                    </section>
                ))}
            </div>
        </div>
    );
}

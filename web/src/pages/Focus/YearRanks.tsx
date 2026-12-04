import { ChartCard } from "@/charts/ChartCard";
import { cx } from "@/lib/cx";
import { fmtNumber, plural } from "@/lib/format";
import { useScope } from "@/state/scope";
import type { FocusResponse } from "@/api/types";
import { PLURAL } from "./shared";

/* ---------------------------------------------------------- year ranks -- */

export function YearRanks({ f }: { f: FocusResponse }) {
    const { sortBy } = useScope();
    const ranks = f.yearRanks ?? [];
    if (ranks.length < 2) return null;
    const best = ranks.reduce((a, b) => (b.rank < a.rank ? b : a));

    return (
        <ChartCard
            title="Year by year"
            subtitle={
                <>
                    Where {f.kind === "artist" ? "they" : "it"} ranked among
                    your {PLURAL[f.kind]} each year, by{" "}
                    {sortBy === "time" ? "time" : "plays"}. Highest:{" "}
                    <strong className="text-ink-2 font-semibold">
                        #{fmtNumber(best.rank)} in {best.year}
                    </strong>
                    .
                </>
            }
        >
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
                {ranks.map((r) => (
                    <li
                        key={r.year}
                        className={cx(
                            "rounded-xl p-3 ring-1",
                            r === best
                                ? "bg-accent/10 ring-accent/40"
                                : "ring-line"
                        )}
                    >
                        <p className="text-ink-3 text-xs">{r.year}</p>
                        <p className="tnum mt-0.5 text-xl font-semibold">
                            #{fmtNumber(r.rank)}
                        </p>
                        <p className="tnum text-ink-3 text-xs">
                            {plural(r.plays, "play")}
                        </p>
                    </li>
                ))}
            </ol>
        </ChartCard>
    );
}

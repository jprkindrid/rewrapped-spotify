import { useState } from "react";
import { Monitor } from "lucide-react";
import { QueryState } from "@/components/QueryState";
import { Segmented } from "@/components/ui";
import { BumpChart } from "@/charts/BumpChart";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { parsePeriod } from "@/lib/format";
import { useBump } from "@/api/queries";
import type { BumpEntry, Entity } from "@/api/types";
import { MAX_MONTHS, LATEST_NOTE, useMonthCap } from "./shared";

/** Same cut for rankings: keep the latest 24 months across every line,
 *  and drop anything that was only in the top 10 before them. */
function latestBumpMonths(entries: BumpEntry[], cap: boolean) {
    if (!cap) return { entries, trimmed: false };
    const all = [
        ...new Set(entries.flatMap((e) => e.timeline.map((t) => t.period))),
    ];
    if (all.length <= MAX_MONTHS) return { entries, trimmed: false };
    const keep = new Set(
        all
            .sort((a, b) => parsePeriod(a).getTime() - parsePeriod(b).getTime())
            .slice(-MAX_MONTHS)
    );
    return {
        entries: entries
            .map((e) => ({
                ...e,
                timeline: e.timeline.filter((t) => keep.has(t.period)),
            }))
            .filter((e) => e.timeline.length > 0),
        trimmed: true,
    };
}

export function RankChanges({ initial }: { initial: "monthly" | "yearly" }) {
    const [entity, setEntity] = useState<Entity>("artists");
    const [interval, setPeriod] = useState(initial);
    const bump = useBump(interval);
    const cap = useMonthCap(interval);
    const { entries, trimmed } = latestBumpMonths(
        (entity === "artists"
            ? bump.data?.top_artists
            : bump.data?.top_tracks) ?? [],
        cap
    );
    const periods = new Set(
        entries.flatMap((e) => e.timeline.map((t) => t.period))
    );
    const unit = interval === "yearly" ? "year" : "month";

    return (
        <ChartCard
            title="Your top 10, over time"
            subtitle={`Rank each ${unit}. A gap means it dropped out of the top 10.${trimmed ? LATEST_NOTE : ""}`}
            actions={
                <>
                    <Segmented
                        size="sm"
                        label="Show"
                        value={entity}
                        onChange={setEntity}
                        options={[
                            { value: "artists", label: "Artists" },
                            { value: "tracks", label: "Tracks" },
                        ]}
                    />
                    <Segmented
                        size="sm"
                        label="Interval"
                        value={interval}
                        onChange={setPeriod}
                        options={[
                            { value: "monthly", label: "Monthly" },
                            { value: "yearly", label: "Yearly" },
                        ]}
                    />
                </>
            }
            table={
                entries.length > 0 && (
                    <DataTable
                        head={[
                            "Name",
                            "Best rank",
                            `${unit[0].toUpperCase() + unit.slice(1)}s in top 10`,
                        ]}
                        rows={[...entries]
                            .sort(
                                (a, b) => b.timeline.length - a.timeline.length
                            )
                            .map((e) => [
                                e.name,
                                `#${Math.min(...e.timeline.map((t) => t.rank))}`,
                                e.timeline.length,
                            ])}
                    />
                )
            }
        >
            {/* Below md the chart is too narrow for its end labels and ten
                lines get tangled; say so rather than pretend. */}
            <p className="bg-raised text-ink-2 mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs md:hidden">
                <Monitor className="size-4 shrink-0" aria-hidden />
                This one’s easier to read on a bigger screen. Tap a line to pick
                it out, or use the table below.
            </p>
            <QueryState
                isPending={bump.isPending}
                error={bump.error}
                isEmpty={periods.size < 2}
                emptyText={
                    entries.length
                        ? `Only one ${unit} in this range. Widen the range or switch to monthly to see movement.`
                        : undefined
                }
                skeleton={<div className="skeleton h-[340px]" />}
            >
                <BumpChart entries={entries} interval={interval} />
            </QueryState>
        </ChartCard>
    );
}

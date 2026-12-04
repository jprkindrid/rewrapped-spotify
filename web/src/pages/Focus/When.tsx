import { ChartCard } from "@/charts/ChartCard";
import { WeekHeatmap } from "@/charts/Heatmaps";
import { hourLift, localClockGrid, peakOf } from "@/lib/clock";
import { WEEKDAYS, fmtHour } from "@/lib/format";
import { useClock } from "@/api/queries";
import type { FocusResponse } from "@/api/types";
import { pronoun } from "./shared";

/* ---------------------------------------------------------------- when -- */

export function When({ f }: { f: FocusResponse }) {
    // Your overall clock over the same range is the baseline: the
    // interesting part is how this one differs from your usual day.
    const all = useClock();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const grid = localClockGrid(f.clock ?? []);
    const peak = peakOf(grid);
    const lift = all.data ? hourLift(grid, localClockGrid(all.data)) : null;
    if (peak.cell.ms === 0) return null;
    const name = pronoun(f);

    return (
        <ChartCard
            title={`When you play ${name}`}
            subtitle={`By day and hour, in your time zone (${tz}).`}
        >
            <p className="text-ink-2 mb-5 text-sm">
                You play {name} most on{" "}
                <strong className="text-ink font-semibold">
                    {WEEKDAYS[peak.peakDay]}s
                </strong>{" "}
                and around{" "}
                <strong className="text-ink font-semibold">
                    {fmtHour(peak.peakHour)}
                </strong>
                .
                {lift && (
                    <>
                        {" "}
                        <strong className="text-ink font-semibold">
                            {fmtHour(lift.hour)}
                        </strong>{" "}
                        stands out: that hour holds {lift.lift.toFixed(1)}× more
                        of {f.kind === "artist" ? "their" : "its"} listening
                        than it does of yours overall.
                    </>
                )}
            </p>
            <WeekHeatmap grid={grid} />
        </ChartCard>
    );
}

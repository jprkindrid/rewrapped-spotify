import { ShareSummaryButton } from "@/components/ShareStory";
import { YearRecord } from "@/charts/YearRecord";
import { localClockGrid, peakOf } from "@/lib/clock";
import {
    WEEKDAYS,
    fmtDuration,
    fmtHour,
    fmtNumber,
    msToHours,
    plural,
} from "@/lib/format";
import { useClock, useDataSpan, useStreaks } from "@/api/queries";
import { scopeLabel, scopeYear, useScope, yearScope } from "@/state/scope";
import { useIsTouch } from "@/lib/useMediaQuery";

/** The headline sentence and a few facts on the left; your years as a
 *  record on the right. Clicking a groove scopes everything to that year. */
export function Hero({
    totalMs,
    tracks,
    artists,
}: {
    totalMs: number;
    tracks: number;
    artists: number;
}) {
    const { scope, setScope } = useScope();
    const span = useDataSpan();
    const year = scopeYear(scope);
    const hours = msToHours(totalMs);
    const touch = useIsTouch();

    return (
        <section className="animate-rise grid grid-cols-1 items-center gap-8 pt-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
            <div>
                <div className="flex items-center justify-between gap-4">
                    <p className="text-ink-3 text-sm">{scopeLabel(scope)}</p>
                    <ShareSummaryButton />
                </div>
                <h1 className="display mt-2 text-5xl sm:text-6xl lg:text-7xl">
                    {fmtNumber(hours)} hours of music
                </h1>
                <p className="text-ink-2 mt-4 max-w-xl text-lg">
                    That’s {fmtNumber(hours / 24)} days, across{" "}
                    {plural(tracks, "track")} by {plural(artists, "artist")}.
                </p>
                <HeroStats totalMs={totalMs} />
            </div>
            {span.data && span.data.years.length > 0 && (
                <div className="w-64 justify-self-center sm:w-72 md:w-80">
                    <YearRecord
                        years={span.data.years}
                        selected={year}
                        onSelect={(y) =>
                            setScope(y === year ? {} : yearScope(y), true)
                        }
                        caption={{
                            title: `${span.data.years.length} years`,
                            sub: touch ? "Tap a groove" : "Click a groove",
                        }}
                    />
                </div>
            )}
        </section>
    );
}

function HeroStats({ totalMs }: { totalMs: number }) {
    const streaks = useStreaks();
    const clock = useClock();
    const peak = clock.data ? peakOf(localClockGrid(clock.data)) : null;
    const s = streaks.data;

    const stats = [
        {
            label: "Days with music",
            value: s ? fmtNumber(s.totalActiveDays) : null,
        },
        {
            label: "Longest streak",
            value: s ? plural(s.longestStreak, "day") : null,
        },
        {
            label: "On a day you listen",
            value:
                s && s.totalActiveDays
                    ? fmtDuration(totalMs / s.totalActiveDays)
                    : null,
        },
        {
            label: "Busiest time",
            value:
                peak && peak.cell.ms > 0
                    ? `${WEEKDAYS[peak.peakDay]}s, ${fmtHour(peak.peakHour)}`
                    : null,
        },
    ];

    return (
        <dl className="border-line mt-8 grid grid-cols-2 gap-x-8 gap-y-4 border-t pt-6 sm:grid-cols-4">
            {stats.map((t) => (
                <div key={t.label}>
                    <dt className="text-ink-3 text-sm">{t.label}</dt>
                    <dd className="mt-1 text-xl font-semibold tracking-tight">
                        {t.value ?? (
                            <span className="skeleton block h-6 w-20" />
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

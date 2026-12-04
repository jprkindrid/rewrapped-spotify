import { useState } from "react";
import { CalendarRange, Check, ChevronDown } from "lucide-react";

import type { DateRange } from "react-day-picker";

import { RangeCalendar } from "@/components/RangeCalendar";
import { Button, Segmented } from "@/components/ui";
import { useWidth } from "@/charts/useSize";
import { cx } from "@/lib/cx";
import { fmtDay, isoDay, parseDay } from "@/lib/format";
import { useDataSpan } from "@/api/queries";
import {
    lastDaysScope,
    scopeLabel,
    scopeYear,
    useScope,
    yearScope,
} from "@/state/scope";
import { useIsTouch } from "@/lib/useMediaQuery";

/** The one filter for everything: which slice of your history, and whether
 *  "top" means most plays or most time. Lives in the URL. */
export function ScopeBar() {
    const { scope, sortBy, setScope } = useScope();
    const span = useDataSpan();
    const [custom, setCustom] = useState(false);

    const activeYear = scopeYear(scope);
    const isAll = !scope.from && !scope.to;
    const last30 = lastDaysScope(30);
    const last365 = lastDaysScope(365);
    const isPreset = (p: { from?: string }) =>
        scope.from === p.from && !scope.to;

    const years = [...(span.data?.years ?? [])].reverse();

    const chip = (active: boolean) =>
        cx(
            "shrink-0 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition active:scale-[0.97]",
            active
                ? "bg-ink text-page"
                : "text-ink-2 hover:bg-raised hover:text-ink"
        );

    const knownPreset =
        isAll || activeYear !== null || isPreset(last30) || isPreset(last365);

    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <div
                    className="flex min-w-0 flex-wrap items-center justify-center gap-1 sm:justify-start"
                    role="group"
                    aria-label="Time range"
                >
                    <button
                        type="button"
                        className={chip(isAll)}
                        aria-pressed={isAll}
                        onClick={() => setScope({}, true)}
                    >
                        All time
                    </button>
                    {years.length > 0 && (
                        <div className="relative">
                            <select
                                aria-label="Year"
                                value={activeYear ?? ""}
                                onChange={(e) =>
                                    setScope(
                                        yearScope(Number(e.target.value)),
                                        true
                                    )
                                }
                                className={cx(
                                    chip(activeYear !== null),
                                    "[&>option]:bg-surface [&>option]:text-ink cursor-pointer appearance-none pr-8"
                                )}
                            >
                                <option value="" disabled hidden>
                                    Year
                                </option>
                                {years.map((y) => (
                                    <option key={y.year} value={y.year}>
                                        {y.year}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown
                                className={cx(
                                    "pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2",
                                    activeYear !== null
                                        ? "text-page"
                                        : "text-ink-3"
                                )}
                                aria-hidden
                            />
                        </div>
                    )}
                    <span
                        className="bg-line mx-1 h-5 w-px shrink-0"
                        aria-hidden
                    />
                    <button
                        type="button"
                        className={chip(isPreset(last365))}
                        aria-pressed={isPreset(last365)}
                        onClick={() => setScope(last365, true)}
                    >
                        Past year
                    </button>
                    <button
                        type="button"
                        className={chip(isPreset(last30))}
                        aria-pressed={isPreset(last30)}
                        onClick={() => setScope(last30, true)}
                    >
                        Past 30 days
                    </button>
                    <button
                        type="button"
                        className={cx(
                            chip(!knownPreset || custom),
                            "inline-flex items-center gap-2"
                        )}
                        aria-expanded={custom}
                        onClick={() => setCustom((c) => !c)}
                    >
                        <CalendarRange className="size-4" aria-hidden />
                        {!knownPreset ? scopeLabel(scope) : "Custom"}
                    </button>
                </div>
                <Segmented
                    className="justify-self-center sm:justify-self-auto"
                    label="Rank by"
                    value={sortBy}
                    onChange={(by) => setScope({ by })}
                    options={[
                        { value: "count", label: "Plays" },
                        { value: "time", label: "Time" },
                    ]}
                />
            </div>
            {custom && (
                <CustomRange
                    firstYear={span.data?.first}
                    lastYear={span.data?.last}
                    key={`${scope.from}-${scope.to}`}
                    onDone={() => setCustom(false)}
                />
            )}
        </div>
    );
}

function CustomRange({
    onDone,
    firstYear,
    lastYear,
}: {
    onDone: () => void;
    firstYear?: number;
    lastYear?: number;
}) {
    const { scope, setScope } = useScope();
    const [ref, width] = useWidth<HTMLDivElement>();
    const touch = useIsTouch();
    const [range, setRange] = useState<DateRange | undefined>(() =>
        scope.from || scope.to
            ? {
                  from: scope.from ? parseDay(scope.from) : undefined,
                  to: scope.to ? parseDay(scope.to) : undefined,
              }
            : undefined
    );

    const apply = () => {
        setScope({
            from: range?.from ? isoDay(range.from) : undefined,
            to: range?.to ? isoDay(range.to) : undefined,
        });
        onDone();
    };

    // Two months side by side when there's room. Open on the month before
    // the current pick (or before today) so the second month is the latest.
    const months = width >= 640 ? 2 : 1;
    const anchor = range?.from ?? new Date();
    const defaultMonth =
        months === 2 && !range?.from
            ? new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1)
            : anchor;

    const label = (d: Date | undefined, empty: string) =>
        d ? fmtDay(d) : <span className="text-ink-3">{empty}</span>;

    return (
        <div
            ref={ref}
            className="animate-fade bg-surface ring-line flex flex-col gap-6 rounded-2xl p-4 ring-1 sm:p-6 lg:flex-row lg:items-start lg:justify-between"
        >
            {width > 0 && (
                <RangeCalendar
                    selected={range}
                    onSelect={setRange}
                    months={months}
                    defaultMonth={defaultMonth}
                    startMonth={
                        firstYear ? new Date(firstYear, 0, 1) : undefined
                    }
                    endMonth={
                        new Date(lastYear ?? new Date().getFullYear(), 11, 31)
                    }
                />
            )}
            <div className="flex flex-col gap-4 lg:w-56">
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-1">
                    <div>
                        <dt className="text-ink-3 text-xs">From</dt>
                        <dd className="mt-1 font-semibold">
                            {label(range?.from, "The beginning")}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-ink-3 text-xs">To</dt>
                        <dd className="mt-1 font-semibold">
                            {label(
                                range?.to,
                                range?.from ? "Pick an end, or today" : "Today"
                            )}
                        </dd>
                    </div>
                </dl>
                <p className="text-ink-3 text-xs">
                    {touch ? "Tap" : "Click"} a start day, then an end day.
                    Apply with only a start for everything since then.
                </p>
                <div className="flex gap-2">
                    <Button variant="primary" size="sm" onClick={apply}>
                        <Check className="size-4" aria-hidden /> Apply
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRange(undefined)}
                        disabled={!range?.from}
                    >
                        Clear
                    </Button>
                    <Button variant="ghost" size="sm" onClick={onDone}>
                        Cancel
                    </Button>
                </div>
            </div>
        </div>
    );
}

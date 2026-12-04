import { useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { QueryState } from "@/components/QueryState";
import { Button, Notice } from "@/components/ui";
import { fmtDay, plural } from "@/lib/format";
import { useOnThisDay } from "@/api/queries";
import { DayHeading } from "./DayHeading";
import { YearCard } from "./YearCard";
import { keyOf, dateOf } from "./shared";

function shift(key: string, days: number) {
    const d = dateOf(key);
    d.setDate(d.getDate() + days);
    return keyOf(d);
}

const longDay = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
});

export function OnThisDayPage() {
    const search = useSearch({ from: "/you/on-this-day" });
    const navigate = useNavigate({ from: "/you/on-this-day" });
    const today = keyOf(new Date());
    const day = search.day ?? today;
    const years = useOnThisDay(day);
    const label = longDay.format(dateOf(day));

    // Today is the default, so it stays out of the URL. Moving to another
    // day drops ?year, which only means something for the day you came in on.
    const setDay = (next: string) =>
        navigate({
            search: (prev) => ({
                ...prev,
                day: next === today ? undefined : next,
                year: undefined,
            }),
            replace: true,
            resetScroll: false,
        });

    const count = years.data?.length ?? 0;
    const target = search.year;
    const targetMissing =
        target !== undefined &&
        count > 0 &&
        !years.data?.some((y) => y.year === target);

    return (
        <div className="flex flex-col gap-8">
            <section className="animate-rise flex flex-col gap-5 pt-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-ink-3 text-sm">On this day</p>
                    <DayHeading day={day} label={label} onPick={setDay} />
                    <p className="text-ink-2 mt-4 text-lg">
                        {years.data === undefined
                            ? " "
                            : count === 0
                              ? "No listening on this date yet."
                              : `You listened on this date in ${plural(count, "year")}.`}
                    </p>
                </div>
                <div className="flex items-center justify-center gap-2 sm:justify-start">
                    <Button
                        size="sm"
                        aria-label="Previous day"
                        onClick={() => setDay(shift(day, -1))}
                    >
                        <ChevronLeft className="size-4" aria-hidden />
                    </Button>
                    {day !== today && (
                        <Button size="sm" onClick={() => setDay(today)}>
                            Today
                        </Button>
                    )}
                    <Button
                        size="sm"
                        aria-label="Next day"
                        onClick={() => setDay(shift(day, 1))}
                    >
                        <ChevronRight className="size-4" aria-hidden />
                    </Button>
                </div>
            </section>

            <QueryState
                isPending={years.isPending}
                error={years.error}
                isEmpty={count === 0}
                emptyText={`Nothing on ${label} in your history. Try another day.`}
                skeleton={<YearsSkeleton />}
            >
                <div className="flex flex-col gap-6">
                    {targetMissing && (
                        <Notice tone="info">
                            You didn’t listen on {fmtDay(dateOf(day, target))}.
                            Here’s that date in other years.
                        </Notice>
                    )}
                    {years.data?.map((y) => (
                        <YearCard
                            key={y.year}
                            entry={y}
                            day={day}
                            target={y.year === target}
                        />
                    ))}
                </div>
            </QueryState>
        </div>
    );
}

function YearsSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            {[0, 1].map((i) => (
                <div key={i} className="skeleton h-80 rounded-2xl" />
            ))}
        </div>
    );
}

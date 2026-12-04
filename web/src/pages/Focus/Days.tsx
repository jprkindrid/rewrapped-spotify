import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Segmented } from "@/components/ui";
import { ChartCard } from "@/charts/ChartCard";
import { CalendarHeatmap } from "@/charts/Heatmaps";
import { isoDay, plural } from "@/lib/format";
import type { FocusResponse } from "@/api/types";
import { pronoun } from "./shared";

/* ---------------------------------------------------------------- days -- */

export function Days({ f }: { f: FocusResponse }) {
    const navigate = useNavigate();
    const cal = f.streaks.calendar ?? [];
    const days = new Map(cal.map((c) => [c.day, c.value]));
    const years = [...new Set(cal.map((c) => Number(c.day.slice(0, 4))))].sort(
        (a, b) => b - a
    );
    const [picked, setPicked] = useState<number | null>(null);
    const year = picked !== null && years.includes(picked) ? picked : years[0];
    if (!year) return null;
    const inYear = cal.filter((c) => c.day.startsWith(String(year))).length;

    return (
        <ChartCard
            title="Every day"
            subtitle={`${plural(inYear, "day")} with ${pronoun(f)} in ${year} · longest run ${plural(f.streaks.longestStreak, "day")}`}
            actions={
                years.length > 1 && (
                    <div className="max-w-full overflow-x-auto sm:max-w-80">
                        <Segmented
                            size="sm"
                            label="Year"
                            value={String(year)}
                            onChange={(y) => setPicked(Number(y))}
                            options={years.map((y) => ({
                                value: String(y),
                                label: String(y),
                            }))}
                        />
                    </div>
                )
            }
        >
            <CalendarHeatmap
                days={days}
                year={year}
                onSelect={(d) =>
                    navigate({
                        to: "/you/on-this-day",
                        search: (prev) => ({
                            from: prev.from,
                            to: prev.to,
                            by: prev.by,
                            day: isoDay(d).slice(5),
                            year: d.getFullYear(),
                        }),
                    })
                }
            />
        </ChartCard>
    );
}

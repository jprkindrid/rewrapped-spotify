import { useMemo, useRef, useState, type PointerEvent } from "react";

import { heat } from "./heat";
import { TipRow, Tooltip } from "./Tooltip";
import { useWidth } from "./useSize";
import { cx } from "@/lib/cx";
import {
    WEEKDAYS,
    fmtDay,
    fmtDuration,
    fmtHour,
    fmtShortMonth,
    isoDay,
} from "@/lib/format";

function ScaleLegend({
    low = "Less",
    high = "More",
}: {
    low?: string;
    high?: string;
}) {
    return (
        <div
            className="text-ink-3 flex items-center gap-2 text-[11px]"
            aria-hidden
        >
            {low}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <span
                    key={t}
                    className="size-3 rounded-[3px]"
                    style={{ background: heat(t) }}
                />
            ))}
            {high}
        </div>
    );
}

/* ------------------------------------------------------------- week -- */

export function WeekHeatmap({ grid }: { grid: number[][] }) {
    const [tip, setTip] = useState<{
        d: number;
        h: number;
        x: number;
        y: number;
    } | null>(null);
    const [ref, width] = useWidth<HTMLDivElement>();
    const max = Math.max(...grid.flat(), 1);
    // Start the week on Monday: reads more naturally for routines.
    const order = [1, 2, 3, 4, 5, 6, 0];

    const onEnter = (e: PointerEvent<HTMLDivElement>, d: number, h: number) => {
        const box = e.currentTarget.getBoundingClientRect();
        const root = e.currentTarget
            .closest("[data-heat-root]")!
            .getBoundingClientRect();
        setTip({
            d,
            h,
            x: box.left - root.left + box.width / 2,
            y: box.top - root.top,
        });
    };

    return (
        <div>
            <div
                ref={ref}
                data-heat-root
                className="relative"
                onPointerLeave={() => setTip(null)}
            >
                <div
                    className="grid gap-[2px]"
                    style={{
                        gridTemplateColumns:
                            "2.25rem repeat(24, minmax(0, 1fr))",
                    }}
                    role="img"
                    aria-label="Listening time by weekday and hour, local time"
                >
                    <span />
                    {Array.from({ length: 24 }, (_, h) => (
                        <span
                            key={h}
                            className="text-ink-3 pb-1 text-center text-[10px]"
                        >
                            {h % 6 === 0 ? fmtHour(h) : ""}
                        </span>
                    ))}
                    {order.map((d) => (
                        <Row
                            key={d}
                            d={d}
                            grid={grid}
                            max={max}
                            onEnter={onEnter}
                            active={tip}
                        />
                    ))}
                </div>
                {tip && (
                    <Tooltip x={tip.x} y={tip.y} width={width}>
                        <div className="mb-1 font-semibold">
                            {WEEKDAYS[tip.d]}, {fmtHour(tip.h)}–
                            {fmtHour((tip.h + 1) % 24)}
                        </div>
                        <TipRow
                            label="Listened"
                            value={fmtDuration(grid[tip.d][tip.h])}
                        />
                    </Tooltip>
                )}
            </div>
            <div className="mt-3 flex justify-end">
                <ScaleLegend />
            </div>
        </div>
    );
}

function Row({
    d,
    grid,
    max,
    onEnter,
    active,
}: {
    d: number;
    grid: number[][];
    max: number;
    onEnter: (e: PointerEvent<HTMLDivElement>, d: number, h: number) => void;
    active: { d: number; h: number } | null;
}) {
    return (
        <>
            <span className="text-ink-3 self-center text-[11px]">
                {WEEKDAYS[d]}
            </span>
            {grid[d].map((ms, h) => (
                <div
                    key={h}
                    onPointerEnter={(e) => onEnter(e, d, h)}
                    className={cx(
                        "aspect-square rounded-[3px] transition-transform",
                        active?.d === d &&
                            active.h === h &&
                            "ring-ink scale-125 ring-2"
                    )}
                    style={{ background: heat(Math.sqrt(ms / max)) }}
                />
            ))}
        </>
    );
}

/* --------------------------------------------------------- calendar -- */

export function CalendarHeatmap({
    days,
    year,
}: {
    /** "YYYY-MM-DD" → ms listened. */
    days: Map<string, number>;
    year: number;
}) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const scrollRef = useRef<HTMLDivElement>(null);
    const [tip, setTip] = useState<{ day: Date; x: number; y: number } | null>(
        null
    );

    const { cells, months, levels } = useMemo(() => {
        const jan1 = new Date(year, 0, 1);
        const start = new Date(year, 0, 1 - jan1.getDay()); // the Sunday on/before
        const cells: {
            date: Date;
            col: number;
            row: number;
            ms: number;
            inYear: boolean;
        }[] = [];
        const months: { col: number; label: string }[] = [];
        for (let i = 0; ; i++) {
            const date = new Date(
                start.getFullYear(),
                start.getMonth(),
                start.getDate() + i
            );
            if (date.getFullYear() > year) break;
            const col = Math.floor(i / 7);
            const inYear = date.getFullYear() === year;
            if (inYear && date.getDate() === 1)
                months.push({ col, label: fmtShortMonth(date) });
            cells.push({
                date,
                col,
                row: date.getDay(),
                ms: days.get(isoDay(date)) ?? 0,
                inYear,
            });
        }
        // Four steps from quartiles of the active days, so one huge day
        // doesn't wash every other day out.
        const vals = cells
            .filter((c) => c.ms > 0)
            .map((c) => c.ms)
            .sort((a, b) => a - b);
        const q = (p: number) => vals[Math.floor(p * (vals.length - 1))] ?? 0;
        return { cells, months, levels: [q(0.25), q(0.5), q(0.75)] };
    }, [days, year]);

    const cols = Math.max(...cells.map((c) => c.col)) + 1;
    const labelW = 28;
    const gap = 2;
    const cell = Math.max(
        6,
        Math.min(16, Math.floor((width - labelW) / cols) - gap)
    );
    const height = 18 + 7 * (cell + gap);

    const level = (ms: number) =>
        ms <= 0
            ? 0
            : ms <= levels[0]
              ? 0.25
              : ms <= levels[1]
                ? 0.5
                : ms <= levels[2]
                  ? 0.75
                  : 1;

    return (
        <div>
            {/* The tooltip lives in this outer box, not the scrolling one:
                overflow-x: auto also forces overflow-y to auto, so a tooltip
                hanging below the last row would add a vertical scrollbar. */}
            <div
                ref={ref}
                className="relative"
                onPointerLeave={() => setTip(null)}
            >
                <div
                    ref={scrollRef}
                    className="overflow-x-auto"
                    onScroll={() => setTip(null)}
                >
                    {width > 0 && (
                        <svg
                            width={labelW + cols * (cell + gap)}
                            height={height}
                            className="block"
                            role="img"
                            aria-label={`Daily listening in ${year}`}
                        >
                            {months.map((m) => (
                                <text
                                    key={m.label}
                                    x={labelW + m.col * (cell + gap)}
                                    y={11}
                                    className="fill-ink-3 text-[10px]"
                                >
                                    {m.label}
                                </text>
                            ))}
                            {[1, 3, 5].map((r) => (
                                <text
                                    key={r}
                                    x={0}
                                    y={18 + r * (cell + gap) + cell / 2}
                                    dy="0.32em"
                                    className="fill-ink-3 text-[10px]"
                                >
                                    {WEEKDAYS[r]}
                                </text>
                            ))}
                            {cells.map((c) =>
                                c.inYear ? (
                                    <rect
                                        key={c.date.getTime()}
                                        x={labelW + c.col * (cell + gap)}
                                        y={18 + c.row * (cell + gap)}
                                        width={cell}
                                        height={cell}
                                        rx={2}
                                        fill={heat(level(c.ms))}
                                        onPointerEnter={() =>
                                            setTip({
                                                day: c.date,
                                                x:
                                                    labelW +
                                                    c.col * (cell + gap) +
                                                    cell / 2 -
                                                    (scrollRef.current
                                                        ?.scrollLeft ?? 0),
                                                y: 18 + c.row * (cell + gap),
                                            })
                                        }
                                    />
                                ) : null
                            )}
                        </svg>
                    )}
                </div>
                {tip && (
                    <Tooltip x={tip.x} y={tip.y} width={width}>
                        <div className="mb-1 font-semibold">
                            {fmtDay(tip.day)}
                        </div>
                        <TipRow
                            label="Listened"
                            value={fmtDuration(days.get(isoDay(tip.day)) ?? 0)}
                        />
                    </Tooltip>
                )}
            </div>
            <div className="mt-3 flex justify-end">
                <ScaleLegend />
            </div>
        </div>
    );
}

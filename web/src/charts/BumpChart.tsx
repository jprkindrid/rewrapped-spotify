import {
    useMemo,
    useState,
    type CSSProperties,
    type PointerEvent,
} from "react";
import { Pin, X } from "lucide-react";

import { linear, thinIndices } from "./scale";
import { TipRow, Tooltip } from "./Tooltip";
import { useWidth } from "./useSize";
import { cx } from "@/lib/cx";
import { fmtPeriod, parsePeriod, plural } from "@/lib/format";
import type { BumpEntry } from "@/api/types";
import { useIsTouch } from "@/lib/useMediaQuery";

const COLORS = Array.from({ length: 10 }, (_, i) => `var(--c${i + 1})`);
const RANKS = 10;
const LABEL_W = 136; // room for end labels on wide screens

interface Line {
    name: string;
    points: { i: number; rank: number }[];
    best: number;
    color: string;
}

/** Rank over time for everything that made a top 10. Every line has its own
 *  color, and lines on the chart at the same time never share one. Hover or
 *  pin lines to fade the rest. */
export function BumpChart({
    entries,
    interval,
    height = 380,
}: {
    entries: BumpEntry[];
    interval: "monthly" | "yearly";
    height?: number;
}) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [pins, setPins] = useState<Set<string>>(new Set());
    const [hover, setHover] = useState<string | null>(null);
    const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
    const touch = useIsTouch();

    const { periods, lines } = useMemo(() => buildLines(entries), [entries]);

    const togglePin = (name: string) =>
        setPins((p) => {
            const next = new Set(p);
            if (next.has(name)) next.delete(name);
            else next.add(name);
            return next;
        });

    const wide = width >= 640;
    const M = { top: 16, right: wide ? LABEL_W : 16, bottom: 28, left: 36 };
    const innerW = Math.max(0, width - M.left - M.right);
    const innerH = height - M.top - M.bottom;
    const x = linear([0, Math.max(1, periods.length - 1)], [0, innerW]);
    const y = linear([1, RANKS], [0, innerH]);

    const placeTip = (e: PointerEvent<SVGGElement>) => {
        const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
        setTip({ x: e.clientX - r.left, y: e.clientY - r.top });
    };

    // Pins left over from another range are ignored.
    const livePins = new Set(
        [...pins].filter((n) => lines.some((l) => l.name === n))
    );
    const focused = new Set(livePins);
    if (hover) focused.add(hover);
    const isFaded = (name: string) => focused.size > 0 && !focused.has(name);

    // Faded lines first, focused on top.
    const ordered = [...lines].sort(
        (a, b) => Number(!isFaded(a.name)) - Number(!isFaded(b.name))
    );
    const hovered = hover ? lines.find((l) => l.name === hover) : null;
    const labelIdx = thinIndices(
        periods.length,
        Math.max(2, Math.floor(innerW / 72))
    );
    const last = periods.length - 1;

    const legend = [...lines].sort(
        (a, b) => b.points.length - a.points.length || a.best - b.best
    );

    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
            <div ref={ref} className="relative min-w-0" style={{ height }}>
                {width > 0 && (
                    <svg
                        width={width}
                        height={height}
                        role="img"
                        aria-label={`Top ${RANKS} rankings across ${periods.length} periods`}
                        onPointerLeave={(e) => {
                            // A lifted finger "leaves" too; keep the tapped
                            // line's readout until the next tap.
                            if (e.pointerType === "touch") return;
                            setHover(null);
                            setTip(null);
                        }}
                    >
                        <g transform={`translate(${M.left},${M.top})`}>
                            {Array.from({ length: RANKS }, (_, k) => k + 1).map(
                                (r) => (
                                    <g
                                        key={r}
                                        transform={`translate(0,${y(r)})`}
                                    >
                                        <line
                                            x2={innerW}
                                            stroke="var(--line)"
                                        />
                                        <text
                                            x={-12}
                                            dy="0.32em"
                                            textAnchor="end"
                                            className="tnum fill-ink-3 text-[11px]"
                                        >
                                            #{r}
                                        </text>
                                    </g>
                                )
                            )}
                            {labelIdx.map((i) => (
                                <text
                                    key={i}
                                    x={x(i)}
                                    y={innerH + 20}
                                    textAnchor="middle"
                                    className="fill-ink-3 text-[11px]"
                                >
                                    {fmtPeriod(periods[i], interval)}
                                </text>
                            ))}

                            {ordered.map((l) => {
                                const faded = isFaded(l.name);
                                const strong = focused.has(l.name);
                                const end = l.points[l.points.length - 1];
                                return (
                                    <g
                                        key={l.name}
                                        className="cursor-pointer transition-opacity"
                                        opacity={faded ? 0.15 : 1}
                                        onPointerEnter={() => setHover(l.name)}
                                        onPointerDown={placeTip}
                                        onPointerMove={placeTip}
                                        onClick={() => {
                                            // On touch there's no hover to
                                            // end, so unpinning also clears
                                            // the highlight and readout.
                                            if (touch && livePins.has(l.name)) {
                                                setHover(null);
                                                setTip(null);
                                            }
                                            togglePin(l.name);
                                        }}
                                    >
                                        {segments(l.points).map((s, k) => {
                                            const d = s
                                                .map(
                                                    (p, j) =>
                                                        `${j ? "L" : "M"}${x(p.i)},${y(p.rank)}`
                                                )
                                                .join("");
                                            return (
                                                <g key={k}>
                                                    {/* Fat invisible stroke: an easy hover target. */}
                                                    <path
                                                        d={d}
                                                        stroke="transparent"
                                                        strokeWidth={14}
                                                        fill="none"
                                                    />
                                                    <path
                                                        d={d}
                                                        fill="none"
                                                        stroke={l.color}
                                                        strokeWidth={
                                                            strong ? 4 : 2.5
                                                        }
                                                        strokeLinejoin="round"
                                                        strokeLinecap="round"
                                                    />
                                                </g>
                                            );
                                        })}
                                        {l.points.map((p) => (
                                            <circle
                                                key={p.i}
                                                cx={x(p.i)}
                                                cy={y(p.rank)}
                                                r={strong ? 5 : 4}
                                                fill="var(--surface)"
                                                stroke={l.color}
                                                strokeWidth={2.5}
                                            />
                                        ))}
                                        {/* Names at the right edge for whatever is in the last period. */}
                                        {wide && end.i === last && (
                                            <text
                                                x={x(end.i) + 12}
                                                y={y(end.rank)}
                                                dy="0.32em"
                                                className={cx(
                                                    "fill-ink text-[11px]",
                                                    strong && "font-semibold"
                                                )}
                                            >
                                                {l.name.length > 20
                                                    ? l.name.slice(0, 19) + "…"
                                                    : l.name}
                                            </text>
                                        )}
                                    </g>
                                );
                            })}
                        </g>
                    </svg>
                )}
                {hovered && tip && (
                    <Tooltip x={tip.x} y={tip.y} width={width}>
                        <div className="mb-1 flex max-w-56 items-center gap-2 font-semibold">
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ background: hovered.color }}
                                aria-hidden
                            />
                            <span className="truncate">{hovered.name}</span>
                        </div>
                        <TipRow label="Best rank" value={`#${hovered.best}`} />
                        <TipRow
                            label="In the top 10"
                            value={plural(
                                hovered.points.length,
                                interval === "yearly" ? "year" : "month"
                            )}
                        />
                        <div className="mt-1 opacity-60">
                            {touch ? "Tap" : "Click"} to{" "}
                            {livePins.has(hovered.name) ? "unpin" : "pin"}
                        </div>
                    </Tooltip>
                )}
            </div>

            <div className="min-w-0">
                <p className="text-ink-3 mb-2 flex items-center gap-2 text-xs">
                    <Pin className="size-4" aria-hidden />{" "}
                    {touch ? "Tap" : "Click"} to pin and compare
                    {livePins.size > 0 && (
                        <button
                            type="button"
                            onClick={() => setPins(new Set())}
                            className="hover:text-ink ml-auto font-medium"
                        >
                            Clear
                        </button>
                    )}
                </p>
                {/* Scrolls inside its own box: as tall as the chart on wide screens,
                    a fixed height when stacked under it on narrow ones. */}
                <ul
                    className="-mr-2 flex max-h-72 flex-col gap-0.5 overflow-y-auto overscroll-contain pr-2 lg:max-h-(--legend-h)"
                    style={
                        { "--legend-h": `${height - 28}px` } as CSSProperties
                    }
                    aria-label="Ranked items"
                >
                    {legend.map((l) => {
                        const pinned = livePins.has(l.name);
                        return (
                            <li key={l.name}>
                                <button
                                    type="button"
                                    aria-pressed={pinned}
                                    onClick={() => togglePin(l.name)}
                                    onPointerEnter={() => setHover(l.name)}
                                    onPointerLeave={() => setHover(null)}
                                    onFocus={() => setHover(l.name)}
                                    onBlur={() => setHover(null)}
                                    className={cx(
                                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors",
                                        pinned
                                            ? "bg-raised"
                                            : "hover:bg-raised/60",
                                        isFaded(l.name) && "opacity-50"
                                    )}
                                >
                                    <span
                                        className="h-1 w-4 shrink-0 rounded-full"
                                        style={{ background: l.color }}
                                        aria-hidden
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {l.name}
                                    </span>
                                    <span className="tnum text-ink-3 shrink-0 text-xs">
                                        #{l.best}
                                    </span>
                                    {pinned && (
                                        <X
                                            className="text-ink-3 size-4 shrink-0"
                                            aria-label="Unpin"
                                        />
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
}

function buildLines(entries: BumpEntry[]) {
    const all = new Set<string>();
    for (const e of entries) for (const t of e.timeline) all.add(t.period);
    const periods = [...all].sort(
        (a, b) => parsePeriod(a).getTime() - parsePeriod(b).getTime()
    );
    const index = new Map(periods.map((p, i) => [p, i]));

    const raw = entries.map((e) => {
        const points = e.timeline
            .map((t) => ({ i: index.get(t.period)!, rank: t.rank }))
            .sort((a, b) => a.i - b.i);
        return {
            name: e.name,
            points,
            best: Math.min(...points.map((p) => p.rank)),
        };
    });

    // Interval coloring: walk lines by first appearance and give each the
    // color least used by lines whose lifetime overlaps it. With ≤10 on the
    // chart per period, simultaneous lines almost always differ.
    const byStart = [...raw].sort(
        (a, b) =>
            a.points[0].i - b.points[0].i ||
            a.best - b.best ||
            a.name.localeCompare(b.name)
    );
    const placed: { start: number; end: number; slot: number }[] = [];
    const color = new Map<string, string>();
    for (const l of byStart) {
        const start = l.points[0].i;
        const end = l.points[l.points.length - 1].i;
        const used = new Array<number>(COLORS.length).fill(0);
        for (const p of placed)
            if (p.start <= end && start <= p.end) used[p.slot]++;
        const slot = used.indexOf(Math.min(...used));
        placed.push({ start, end, slot });
        color.set(l.name, COLORS[slot]);
    }

    const lines: Line[] = raw.map((l) => ({ ...l, color: color.get(l.name)! }));
    return { periods, lines };
}

/** Split into runs of consecutive periods: leaving the top 10 breaks the line. */
function segments(points: Line["points"]) {
    const out: Line["points"][] = [];
    for (const p of points) {
        const cur = out[out.length - 1];
        if (cur && cur[cur.length - 1].i === p.i - 1) cur.push(p);
        else out.push([p]);
    }
    return out;
}

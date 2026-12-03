import { useState, type PointerEvent } from "react";

import { linear, nearestIndex, niceTicks, thinIndices } from "./scale";
import { TipRow, Tooltip } from "./Tooltip";
import { useWidth } from "./useSize";
import { fmtCompact } from "@/lib/format";

export interface Point {
    /** Short label for the x axis ("2024", "Mar"). */
    tick: string;
    /** Full label for the tooltip ("March 2024"). */
    label: string;
    value: number;
}

const M = { top: 12, right: 8, bottom: 28, left: 44 };

/** One series over time, on one axis. Columns for a handful of points,
 *  a line with a soft wash for many. */
export function TimeSeriesChart({
    data,
    height = 240,
    color = "var(--accent)",
    valueLabel,
    formatValue = fmtCompact,
    formatAxis = fmtCompact,
    ariaLabel,
}: {
    data: Point[];
    height?: number;
    color?: string;
    valueLabel: string;
    formatValue?: (v: number) => string;
    formatAxis?: (v: number) => string;
    ariaLabel: string;
}) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [hover, setHover] = useState<number | null>(null);

    const columns = data.length <= 24;
    const innerW = Math.max(0, width - M.left - M.right);
    const innerH = height - M.top - M.bottom;

    const max = Math.max(...data.map((d) => d.value), 0);
    const ticks = niceTicks(max, 4);
    const y = linear([0, ticks[ticks.length - 1] || 1], [innerH, 0]);

    // Columns sit in equal bands; a line's points span edge to edge.
    const band = data.length ? innerW / data.length : 0;
    const xs = data.map((_, i) =>
        columns
            ? band * (i + 0.5)
            : data.length === 1
              ? innerW / 2
              : (i / (data.length - 1)) * innerW
    );
    const barW = Math.min(24, Math.max(2, band - 2)); // capped, 2px air between

    const labelIdx = new Set(
        thinIndices(data.length, Math.max(2, Math.floor(innerW / 64)))
    );

    const onMove = (e: PointerEvent<SVGRectElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setHover(nearestIndex(xs, e.clientX - rect.left));
    };

    const line = xs
        .map((x, i) => `${i ? "L" : "M"}${x},${y(data[i].value)}`)
        .join("");
    const area = data.length
        ? `${line}L${xs[xs.length - 1]},${innerH}L${xs[0]},${innerH}Z`
        : "";

    const h = hover !== null ? data[hover] : null;

    return (
        <div ref={ref} className="relative w-full" style={{ height }}>
            {width > 0 && (
                <svg
                    width={width}
                    height={height}
                    role="img"
                    aria-label={ariaLabel}
                >
                    <g transform={`translate(${M.left},${M.top})`}>
                        {ticks.map((t) => (
                            <g key={t} transform={`translate(0,${y(t)})`}>
                                <line
                                    x2={innerW}
                                    stroke={
                                        t === 0 ? "var(--axis)" : "var(--line)"
                                    }
                                />
                                <text
                                    x={-8}
                                    dy="0.32em"
                                    textAnchor="end"
                                    className="tnum fill-ink-3 text-[11px]"
                                >
                                    {formatAxis(t)}
                                </text>
                            </g>
                        ))}

                        {data.map((d, i) =>
                            labelIdx.has(i) ? (
                                <text
                                    key={i}
                                    x={xs[i]}
                                    y={innerH + 18}
                                    textAnchor="middle"
                                    className="fill-ink-3 text-[11px]"
                                >
                                    {d.tick}
                                </text>
                            ) : null
                        )}

                        {columns ? (
                            data.map((d, i) => {
                                const top = y(d.value);
                                const hgt = innerH - top;
                                const r = Math.min(4, barW / 2, hgt);
                                const x0 = xs[i] - barW / 2;
                                // Rounded data end, square at the baseline.
                                const path = `M${x0},${innerH}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${innerH}Z`;
                                return (
                                    <path
                                        key={i}
                                        d={hgt > 0 ? path : ""}
                                        fill={color}
                                        opacity={
                                            hover === null || hover === i
                                                ? 1
                                                : 0.45
                                        }
                                        className="transition-opacity"
                                    />
                                );
                            })
                        ) : (
                            <>
                                <path d={area} fill={color} opacity={0.12} />
                                <path
                                    d={line}
                                    fill="none"
                                    stroke={color}
                                    strokeWidth={2}
                                    strokeLinejoin="round"
                                    strokeLinecap="round"
                                />
                            </>
                        )}

                        {h && hover !== null && !columns && (
                            <>
                                <line
                                    x1={xs[hover]}
                                    x2={xs[hover]}
                                    y2={innerH}
                                    stroke="var(--axis)"
                                />
                                <circle
                                    cx={xs[hover]}
                                    cy={y(h.value)}
                                    r={5}
                                    fill={color}
                                    stroke="var(--surface)"
                                    strokeWidth={2}
                                />
                            </>
                        )}

                        <rect
                            width={innerW}
                            height={innerH}
                            fill="transparent"
                            // Touch: a tap picks a point and a sideways drag
                            // scrubs (pan-y leaves vertical swipes to the
                            // page). Lifting the finger fires pointerleave,
                            // so the readout stays until the next tap.
                            style={{ touchAction: "pan-y" }}
                            onPointerDown={onMove}
                            onPointerMove={onMove}
                            onPointerLeave={(e) =>
                                e.pointerType !== "touch" && setHover(null)
                            }
                        />
                    </g>
                </svg>
            )}
            {h && hover !== null && (
                <Tooltip
                    x={xs[hover] + M.left}
                    y={y(h.value) + M.top}
                    width={width}
                >
                    <div className="mb-1 font-semibold">{h.label}</div>
                    <TipRow label={valueLabel} value={formatValue(h.value)} />
                </Tooltip>
            )}
        </div>
    );
}

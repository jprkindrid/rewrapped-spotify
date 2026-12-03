import { useState } from "react";

import { heat } from "./heat";
import { fmtNumber, msToHours } from "@/lib/format";

export interface YearGroove {
    year: number;
    totalMs: number;
    /** Optional line under the year in the label, like that year's top artist. */
    note?: string;
}

/** Your listening as a record: one groove per year. A record plays from the
 *  edge inward, so the first year is the outermost groove. Shade is hours
 *  that year (one hue, light to strong). The center label reads out the
 *  groove you point at, or the total. */
export function YearRecord({
    years,
    selected,
    onSelect,
    size = 320,
    caption,
}: {
    years: YearGroove[];
    /** A year to emphasise; the others recede. */
    selected?: number | null;
    /** Makes grooves clickable (e.g. to scope to that year). */
    onSelect?: (year: number) => void;
    size?: number;
    /** Center text when nothing is pointed at. */
    caption?: { title: string; sub: string };
}) {
    const [hover, setHover] = useState<number | null>(null);

    const c = size / 2;
    const outer = c - 2;
    const labelR = size * 0.2;
    const n = Math.max(1, years.length);
    const band = (outer - labelR - 6) / n;
    const max = Math.max(...years.map((y) => y.totalMs), 1);

    const shown = years.find((y) => y.year === (hover ?? selected));
    const totalMs = years.reduce((s, y) => s + y.totalMs, 0);
    const title = shown
        ? String(shown.year)
        : (caption?.title ?? `${fmtNumber(msToHours(totalMs))} hrs`);
    const sub = shown
        ? (shown.note ?? `${fmtNumber(msToHours(shown.totalMs))} hours`)
        : (caption?.sub ??
          `${years[0]?.year}–${years[years.length - 1]?.year}`);

    return (
        <figure className="relative mx-auto w-full" style={{ maxWidth: size }}>
            <svg
                viewBox={`0 0 ${size} ${size}`}
                className="block h-auto w-full"
                role="img"
                aria-label={`Hours listened per year, ${years[0]?.year} to ${years[years.length - 1]?.year}`}
                onPointerLeave={(e) =>
                    e.pointerType !== "touch" && setHover(null)
                }
            >
                {/* the disc */}
                <circle cx={c} cy={c} r={outer} fill="var(--raised)" />
                {years.map((y, i) => {
                    // i = 0 is the first year: the outermost groove.
                    const r = outer - band * (i + 0.5) - 2;
                    const dim =
                        selected != null &&
                        y.year !== selected &&
                        hover !== y.year;
                    return (
                        <circle
                            key={y.year}
                            cx={c}
                            cy={c}
                            r={r}
                            fill="none"
                            stroke={heat(Math.sqrt(y.totalMs / max))}
                            strokeWidth={Math.max(1, band - 2)}
                            opacity={dim ? 0.3 : 1}
                            className={
                                onSelect
                                    ? "cursor-pointer transition-opacity"
                                    : "transition-opacity"
                            }
                            onPointerEnter={() => setHover(y.year)}
                            onClick={
                                onSelect ? () => onSelect(y.year) : undefined
                            }
                        />
                    );
                })}
                {/* the label and spindle hole */}
                <circle cx={c} cy={c} r={labelR} fill="var(--accent)" />
                <circle cx={c} cy={c} r={3} fill="var(--page)" />
                <text
                    x={c}
                    y={c - 10}
                    textAnchor="middle"
                    className="tnum fill-on-accent text-[22px] font-semibold"
                    style={{ letterSpacing: "-0.02em" }}
                >
                    {title}
                </text>
                <text
                    x={c}
                    y={c + 22}
                    textAnchor="middle"
                    className="fill-on-accent text-[11px] font-medium opacity-80"
                >
                    {sub.length > 22 ? sub.slice(0, 21) + "…" : sub}
                </text>
            </svg>
            {/* The same numbers for screen readers and keyboard users. */}
            {onSelect ? (
                <div className="sr-only">
                    {years.map((y) => (
                        <button
                            key={y.year}
                            type="button"
                            onClick={() => onSelect(y.year)}
                        >
                            Show {y.year}: {fmtNumber(msToHours(y.totalMs))}{" "}
                            hours
                        </button>
                    ))}
                </div>
            ) : (
                <ul className="sr-only">
                    {years.map((y) => (
                        <li key={y.year}>
                            {y.year}: {fmtNumber(msToHours(y.totalMs))} hours
                            {y.note ? `, ${y.note}` : ""}
                        </li>
                    ))}
                </ul>
            )}
        </figure>
    );
}

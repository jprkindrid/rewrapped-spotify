import type { ReactNode } from "react";

/** Positioned inside a `relative` chart container, flipping sides near the
 *  right edge so it never runs off the chart. */
export function Tooltip({
    x,
    y,
    width,
    children,
}: {
    x: number;
    y: number;
    width: number;
    children: ReactNode;
}) {
    const flip = x > width * 0.6;
    return (
        <div
            role="tooltip"
            className="bg-ink text-page pointer-events-none absolute z-10 min-w-36 rounded-xl px-3 py-2 text-xs shadow-lg"
            style={{
                left: flip ? undefined : x + 14,
                right: flip ? width - x + 14 : undefined,
                top: Math.max(0, y - 12),
            }}
        >
            {children}
        </div>
    );
}

export function TipRow({
    label,
    value,
    swatch,
}: {
    label: ReactNode;
    value: ReactNode;
    swatch?: string;
}) {
    return (
        <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 opacity-75">
                {swatch && (
                    <span
                        className="size-2 rounded-full"
                        style={{ background: swatch }}
                        aria-hidden
                    />
                )}
                {label}
            </span>
            <span className="tnum font-semibold">{value}</span>
        </div>
    );
}

import { useLayoutEffect, useRef, type ReactNode } from "react";

const OFFSET = 14;

/** Positioned inside a `relative` chart container, beside the point and on
 *  whichever side has more room. After it renders, its real width is
 *  measured and it is nudged back inside the chart, so on a narrow phone a
 *  tooltip never pokes past the card and makes the page scroll sideways. */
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
    const ref = useRef<HTMLDivElement>(null);
    const flip = x > width / 2;

    // Runs before paint, so the first frame is already in place.
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const w = el.offsetWidth;
        const ideal = flip ? x - OFFSET - w : x + OFFSET;
        el.style.left = `${Math.max(0, Math.min(ideal, width - w))}px`;
    });

    return (
        <div
            ref={ref}
            role="tooltip"
            className="bg-ink text-page pointer-events-none absolute z-10 min-w-36 rounded-xl px-3 py-2 text-xs shadow-lg"
            style={{
                left: flip ? Math.max(0, x - OFFSET - 144) : x + OFFSET,
                top: Math.max(0, y - 12),
                maxWidth: width || undefined,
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

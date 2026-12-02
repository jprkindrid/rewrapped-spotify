/* Tiny replacements for d3-scale: enough for these charts. */

export type Scale = (v: number) => number;

/** Maps [d0, d1] onto [r0, r1] in a straight line. */
export function linear(
    [d0, d1]: [number, number],
    [r0, r1]: [number, number]
): Scale {
    const span = d1 - d0 || 1;
    return (v) => r0 + ((v - d0) / span) * (r1 - r0);
}

/** "Nice" axis ticks from 0 to at least max: steps of 1, 2 or 5 × 10^n. */
export function niceTicks(max: number, count = 4): number[] {
    if (max <= 0) return [0];
    const raw = max / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
    const ticks: number[] = [];
    for (let v = 0; v < max + step * 0.999; v += step)
        ticks.push(+v.toPrecision(12));
    return ticks;
}

/** Index of the item whose x is nearest to px (xs sorted ascending). */
export function nearestIndex(xs: number[], px: number): number {
    let lo = 0;
    let hi = xs.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] < px) lo = mid;
        else hi = mid;
    }
    return Math.abs(xs[lo] - px) <= Math.abs(xs[hi] - px) ? lo : hi;
}

/** Evenly thin a list of label indices so they don't collide. */
export function thinIndices(n: number, maxLabels: number): number[] {
    if (n <= maxLabels) return [...Array(n).keys()];
    const step = Math.ceil(n / maxLabels);
    const out: number[] = [];
    for (let i = 0; i < n; i += step) out.push(i);
    return out;
}

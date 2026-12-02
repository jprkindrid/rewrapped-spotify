/** One hue, light → strong, mixed from the surface so it is right in both
 *  themes. Zero is a quiet neutral, not the faintest green. */
export function heat(t: number): string {
    if (t <= 0) return "var(--raised)";
    const pct = Math.round(18 + 82 * Math.min(1, t));
    return `color-mix(in oklab, var(--accent) ${pct}%, var(--raised))`;
}

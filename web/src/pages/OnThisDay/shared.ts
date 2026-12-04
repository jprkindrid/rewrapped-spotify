/** Rows each list shows before "Show all". */
export const PREVIEW = 5;

/* Days are "MM-DD" keys. Date math runs in 2000, a leap year, so Feb 29
   exists and stepping past Dec 31 wraps to Jan 1 (only MM-DD is kept). */

const pad = (n: number) => String(n).padStart(2, "0");

export const keyOf = (d: Date) =>
    `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dateOf(key: string, year = 2000) {
    const [m, d] = key.split("-").map(Number);
    return new Date(year, m - 1, d);
}

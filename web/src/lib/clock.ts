import type { ClockEntry } from "./types";

/** The server buckets by UTC weekday × hour, but each bucket carries a real
 *  timestamp from inside it. Re-bucket by that timestamp in the browser's
 *  time zone so "when you listen" means your local clock. Returns
 *  grid[weekday 0=Sun][hour] in ms. */
export function localClockGrid(entries: ClockEntry[]): number[][] {
    const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    for (const e of entries) {
        if (!e.totalMs) continue;
        const d = new Date(e.timestamp);
        grid[d.getDay()][d.getHours()] += e.totalMs;
    }
    return grid;
}

export function peakOf(grid: number[][]) {
    let best = { day: 0, hour: 0, ms: 0 };
    const byHour = new Array<number>(24).fill(0);
    const byDay = new Array<number>(7).fill(0);
    grid.forEach((row, day) =>
        row.forEach((ms, hour) => {
            byHour[hour] += ms;
            byDay[day] += ms;
            if (ms > best.ms) best = { day, hour, ms };
        })
    );
    const peakHour = byHour.indexOf(Math.max(...byHour));
    const peakDay = byDay.indexOf(Math.max(...byDay));
    return { cell: best, peakHour, peakDay, byHour, byDay };
}

import type { ClockEntry } from "@/api/types";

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

/** The hour of day where `focus` takes the biggest share of its own
 *  listening compared with how `all` your listening spreads over the day.
 *  lift 2 means that hour holds twice the share it does overall. Hours with
 *  under 4% of the focus listening are skipped so one stray play can't win.
 *  Null when nothing stands out (lift under 1.3). */
export function hourLift(focus: number[][], all: number[][]) {
    const byHour = (grid: number[][]) =>
        Array.from({ length: 24 }, (_, h) =>
            grid.reduce((n, row) => n + row[h], 0)
        );
    const f = byHour(focus);
    const a = byHour(all);
    const fTotal = f.reduce((x, y) => x + y, 0);
    const aTotal = a.reduce((x, y) => x + y, 0);
    if (!fTotal || !aTotal) return null;

    let best: { hour: number; lift: number; share: number } | null = null;
    for (let h = 0; h < 24; h++) {
        const share = f[h] / fTotal;
        if (share < 0.04 || !a[h]) continue;
        const lift = share / (a[h] / aTotal);
        if (!best || lift > best.lift) best = { hour: h, lift, share };
    }
    return best && best.lift >= 1.3 ? best : null;
}

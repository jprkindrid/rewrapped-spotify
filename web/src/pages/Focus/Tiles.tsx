import { type ReactNode } from "react";
import { Card } from "@/components/ui";
import {
    fmtDay,
    fmtDuration,
    fmtListen,
    fmtNumber,
    parseDay,
    plural,
} from "@/lib/format";
import { useScope } from "@/state/scope";
import type { FocusResponse } from "@/api/types";
import { pct, PLURAL, pronoun } from "./shared";

/* --------------------------------------------------------------- tiles -- */

function Tile({
    label,
    value,
    note,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
}) {
    return (
        <Card className="p-5">
            <p className="text-ink-3 text-sm">{label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                {value}
            </p>
            {note && <p className="text-ink-3 mt-1 text-xs">{note}</p>}
        </Card>
    );
}

export function Tiles({ f }: { f: FocusResponse }) {
    const { sortBy } = useScope();
    const what = PLURAL[f.kind];

    return (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
                label="Plays"
                value={fmtNumber(f.range.plays)}
                note={`${fmtNumber(f.allTime.plays)} all time`}
            />
            <Tile
                label="Time listened"
                value={fmtListen(f.range.totalMs)}
                note={`${fmtDuration(f.allTime.totalMs)} all time`}
            />
            <Tile
                label="Of your listening"
                value={pct(f.range.share)}
                note="of all the time you spent listening"
            />
            <Tile
                label="Rank"
                value={f.range.rank ? `#${fmtNumber(f.range.rank)}` : "—"}
                note={`of ${fmtNumber(f.range.of)} ${what}, by ${sortBy === "time" ? "time" : "plays"}`}
            />
            {f.first && (
                <Tile
                    label="First played"
                    value={fmtDay(parseDay(f.first.day))}
                    note={f.kind !== "track" ? f.first.track : undefined}
                />
            )}
            {f.last && (
                <Tile
                    label="Last played"
                    value={fmtDay(parseDay(f.last.day))}
                    note={f.kind !== "track" ? f.last.track : undefined}
                />
            )}
            {f.biggestDay && (
                <Tile
                    label="Biggest day"
                    value={plural(f.biggestDay.plays, "play")}
                    note={fmtDay(parseDay(f.biggestDay.day))}
                />
            )}
            <Tile
                label="Longest streak"
                value={plural(f.streaks.longestStreak, "day")}
                note={`${plural(f.streaks.totalActiveDays, "day")} with ${pronoun(f)}`}
            />
        </div>
    );
}

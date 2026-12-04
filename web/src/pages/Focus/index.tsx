import { Link, useSearch } from "@tanstack/react-router";
import { FocusSearch } from "@/components/FocusSearch";
import { QueryState } from "@/components/QueryState";
import { Card } from "@/components/ui";
import { fmtDay, parseDay } from "@/lib/format";
import { useFocus } from "@/api/queries";
import { scopePhrase, useScope } from "@/state/scope";
import type { FocusResponse } from "@/api/types";
import { Albums } from "./Albums";
import { Days } from "./Days";
import { Header } from "./Header";
import { OverTime } from "./OverTime";
import { Tiles } from "./Tiles";
import { TopTracks } from "./TopTracks";
import { When } from "./When";
import { YearRanks } from "./YearRanks";
import { type Target } from "./shared";

export function FocusPage() {
    const { artist, track, album } = useSearch({ from: "/you/focus" });
    return (
        <div className="flex flex-col gap-6">
            <FocusSearch />
            {artist ? (
                // Keyed so switching from one artist to another starts fresh
                // (year pickers and toggles reset) instead of carrying state
                // across.
                <Focus
                    key={[artist, track, album].join("|")}
                    target={{ artist, track, album }}
                />
            ) : (
                <Card className="p-8 text-center">
                    <p className="text-ink-2">
                        Search for an artist, track or album above, or pick one
                        from{" "}
                        <Link
                            to="/you/top"
                            search={true}
                            className="text-ink font-semibold underline underline-offset-2"
                        >
                            your top lists
                        </Link>
                        .
                    </p>
                </Card>
            )}
        </div>
    );
}

function Focus({ target }: { target: Target }) {
    const res = useFocus(target);
    const f = res.data;

    return (
        <div className="flex flex-col gap-6">
            <Header target={target} f={f} />
            <QueryState
                isPending={res.isPending}
                error={res.error}
                isEmpty={false}
                skeleton={<FocusSkeleton />}
            >
                {f && (
                    <>
                        <Tiles f={f} />
                        {f.range.plays === 0 ? (
                            <NotInRange f={f} />
                        ) : (
                            <>
                                <OverTime f={f} />
                                <When f={f} />
                                <Days f={f} />
                                {f.kind === "artist" && (
                                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                                        <TopTracks f={f} />
                                        <Albums f={f} />
                                    </div>
                                )}
                                {f.kind === "album" && <TopTracks f={f} />}
                            </>
                        )}
                        <YearRanks f={f} />
                    </>
                )}
            </QueryState>
        </div>
    );
}

function NotInRange({ f }: { f: FocusResponse }) {
    const { scope } = useScope();
    const name = f.track ?? f.album ?? f.artist;
    return (
        <Card className="p-6">
            <p className="text-ink-2">
                You didn’t play {name} {scopePhrase(scope) ?? "in this range"}.
                {f.last &&
                    ` The last time was ${fmtDay(parseDay(f.last.day))}.`}{" "}
                Widen the range above to see more.
            </p>
        </Card>
    );
}

function FocusSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="skeleton h-28 rounded-2xl" />
                ))}
            </div>
            <div className="skeleton h-72 rounded-2xl" />
            <div className="skeleton h-64 rounded-2xl" />
        </div>
    );
}

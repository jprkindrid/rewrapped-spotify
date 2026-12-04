import { QueryState } from "@/components/QueryState";
import { RankRowSkeleton } from "@/components/RankRow";
import { useSummary } from "@/api/queries";
import { Hero } from "./Hero";
import { OverTime } from "./OverTime";
import { TopArtists, TopTracks } from "./TopLists";

export function OverviewPage() {
    const summary = useSummary(5);

    return (
        <QueryState
            isPending={summary.isPending}
            error={summary.error}
            isEmpty={summary.data?.total_tracks_count === 0}
            skeleton={<OverviewSkeleton />}
        >
            {summary.data && (
                <div className="flex flex-col gap-8">
                    <Hero
                        totalMs={summary.data.total_time_listening}
                        tracks={summary.data.total_tracks_count}
                        artists={summary.data.total_artists_count}
                    />
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                        <TopArtists entries={summary.data.top_artists ?? []} />
                        <TopTracks entries={summary.data.top_tracks ?? []} />
                    </div>
                    <OverTime />
                </div>
            )}
        </QueryState>
    );
}

function OverviewSkeleton() {
    return (
        <div className="flex flex-col gap-6 py-4">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-32 w-2/3" />
            <div className="skeleton h-12 w-full" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                <RankRowSkeleton />
                <RankRowSkeleton />
            </div>
        </div>
    );
}

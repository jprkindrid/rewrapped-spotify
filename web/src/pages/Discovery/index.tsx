import { useNavigate, useSearch } from "@tanstack/react-router";
import { QueryState } from "@/components/QueryState";
import { Card } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useDiscovery } from "@/api/queries";
import { useIsLarge } from "@/lib/useMediaQuery";
import { ArtistPanel, ArtistSheet } from "./ArtistDetail";
import { Lookup } from "./Lookup";
import { Timeline } from "./Timeline";

/** The open artist lives in the URL (?artist=Name), so other pages can link
 *  straight to it and Back closes it. Opening pushes a history entry;
 *  closing replaces it, so Back after closing doesn't reopen it. Search-only
 *  navigations keep the scroll position. */
function useOpenArtist() {
    const { artist } = useSearch({ from: "/you/discovery" });
    const navigate = useNavigate();
    const go = (name: string | undefined) =>
        navigate({
            to: "/you/discovery",
            search: (prev) => ({ ...prev, artist: name }),
            replace: !name,
            resetScroll: false,
        });
    return {
        artist,
        open: (name: string) => go(name),
        close: () => go(undefined),
    };
}

export function DiscoveryPage() {
    const disc = useDiscovery();
    const artists = disc.data ?? [];
    const { artist, open, close } = useOpenArtist();
    // Large screens show the artist in the side column; smaller ones, where
    // that column sits below the timeline, use a sheet instead.
    const large = useIsLarge();

    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Discovery</h1>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <Card>
                    <QueryState
                        isPending={disc.isPending}
                        error={disc.error}
                        isEmpty={!artists.length}
                        skeleton={<div className="skeleton h-96" />}
                    >
                        <Timeline
                            artists={artists}
                            selected={artist}
                            onSelect={open}
                        />
                    </QueryState>
                </Card>
                <div className="order-first lg:sticky lg:top-28 lg:order-none">
                    {artist && large && (
                        <ArtistPanel name={artist} onClose={close} />
                    )}
                    {/* Hidden, not unmounted, so the search survives. */}
                    <div className={cx(artist && large && "hidden")}>
                        <Lookup selected={artist} onSelect={open} />
                    </div>
                </div>
            </div>
            {!large && <ArtistSheet name={artist} onClose={close} />}
        </div>
    );
}

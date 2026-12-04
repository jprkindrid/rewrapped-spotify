import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { sheetActionClass } from "@/components/sheetStyles";
import { type ScopeSearch } from "@/state/scope";

/** From a popover to the artist's full track history in Discovery. Keeps
 *  the scope (from/to/by) so the timeline there matches, but not Top's own
 *  ?tab. */
export function DiscoveryLink({
    artist,
    isArtist,
}: {
    artist?: string;
    isArtist: boolean;
}) {
    if (!artist) return null;
    return (
        <Link
            to="/you/discovery"
            search={(prev: ScopeSearch) => ({
                from: prev.from,
                to: prev.to,
                by: prev.by,
                artist,
            })}
            className={sheetActionClass}
        >
            {isArtist ? "See all their tracks" : `More by ${artist}`}
            <ArrowRight className="size-4" aria-hidden />
        </Link>
    );
}

import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { sheetActionClass } from "@/components/sheetStyles";
import { cx } from "@/lib/cx";
import type { ScopeSearch } from "@/state/scope";

/** From a popover or panel to the focus page for an artist, or one of
 *  their tracks or albums. Keeps the scope (from/to/by) and drops the page's own
 *  params. Styled as a sheet action unless `className` says otherwise. */
export function FocusLink({
    artist,
    track,
    album,
    className,
    onClick,
    children,
}: {
    artist?: string;
    track?: string;
    /** For albums, `artist` is the one it's opened from. */
    album?: string;
    className?: string;
    onClick?: () => void;
    children?: React.ReactNode;
}) {
    if (!artist) return null;
    return (
        <Link
            to="/you/focus"
            search={(prev: ScopeSearch) => ({
                from: prev.from,
                to: prev.to,
                by: prev.by,
                artist,
                track,
                album,
            })}
            className={className ?? cx(sheetActionClass)}
            onClick={onClick}
        >
            {children ?? (
                <>
                    View full insights
                    <ArrowRight className="size-4" aria-hidden />
                </>
            )}
        </Link>
    );
}

import { ExternalLink } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { DetailRow, type Details } from "@/components/DetailRow";
import { cx } from "@/lib/cx";
import { fmtDuration, fmtNumber } from "@/lib/format";
import type { SortBy } from "@/lib/types";

/** One ranked artist or track: rank, art, name, and the metric being ranked
 *  by, with a thin bar relative to #1 so gaps between ranks are visible.
 *  With `details` the row opens a popover, which also carries the link. */
export function RankRow({
    rank,
    kind,
    name,
    sub,
    count,
    totalMs,
    sortBy,
    max,
    image,
    href,
    compact,
    details,
}: {
    rank: number;
    kind: "artist" | "track";
    name: string;
    sub?: string;
    count: number;
    totalMs: number;
    sortBy: SortBy;
    /** The #1 value in the same unit, for the bar. */
    max: number;
    image?: string;
    href?: string;
    compact?: boolean;
    details?: Details;
}) {
    // A detail row is a button, which can't hold a link; the popover
    // carries the Spotify link instead.
    const showLink = href && !details;
    const className =
        "group flex items-center gap-3 rounded-2xl px-2 py-2 transition sm:gap-4";
    const value = sortBy === "time" ? totalMs : count;
    const primary =
        sortBy === "time" ? fmtDuration(totalMs) : `${fmtNumber(count)} plays`;
    const secondary =
        sortBy === "time" ? `${fmtNumber(count)} plays` : fmtDuration(totalMs);

    const content = (
        <>
            <span
                className={cx(
                    "tnum text-ink-3 w-8 shrink-0 text-right font-semibold",
                    rank < 10 ? "text-base" : "text-sm"
                )}
            >
                {rank}
            </span>
            <Artwork
                src={image}
                kind={kind}
                className={compact ? "size-11" : "size-12 sm:size-14"}
            />
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{name}</p>
                    {showLink && (
                        <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="text-ink-3 hover:text-accent-ink shrink-0 opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                            aria-label={`Open ${name} in Spotify`}
                        >
                            <ExternalLink className="size-4" aria-hidden />
                        </a>
                    )}
                </div>
                {sub && <p className="text-ink-2 truncate text-sm">{sub}</p>}
                <div
                    className="bg-raised mt-2 h-1 overflow-hidden rounded-full"
                    aria-hidden
                >
                    <div
                        className={cx(
                            "h-full rounded-full",
                            rank === 1 ? "bg-accent" : "bg-axis"
                        )}
                        style={{
                            width: `${Math.max(2, (value / (max || 1)) * 100)}%`,
                        }}
                    />
                </div>
            </div>
            <div className="shrink-0 text-right">
                <p className="tnum text-sm font-semibold">{primary}</p>
                <p className="tnum text-ink-3 text-xs">{secondary}</p>
            </div>
        </>
    );

    if (details) {
        return (
            <DetailRow className={className} details={details}>
                {content}
            </DetailRow>
        );
    }
    return <li className={cx("hover:bg-raised/60", className)}>{content}</li>;
}

export function RankRowSkeleton({ n = 5 }: { n?: number }) {
    return (
        <ul className="flex flex-col gap-1">
            {Array.from({ length: n }, (_, i) => (
                <li key={i} className="flex items-center gap-4 px-2 py-2">
                    <span className="w-8" />
                    <span className="skeleton size-12 shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="skeleton h-3.5 w-2/5" />
                        <div className="skeleton h-3 w-1/4" />
                    </div>
                    <div className="skeleton h-3.5 w-16" />
                </li>
            ))}
        </ul>
    );
}

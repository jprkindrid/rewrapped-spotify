import { useEffect, useRef, useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Artwork } from "@/components/Artwork";
import { CloseButton } from "@/components/DetailRow";
import { FocusLink } from "@/components/FocusLink";
import { QueryState } from "@/components/QueryState";
import {
    rowButtonClass,
    sheetActionClass,
    sheetClass,
} from "@/components/sheetStyles";
import { cx } from "@/lib/cx";
import { fmtDay, fmtDuration, parseDay, plural } from "@/lib/format";
import { useArtistTracks, useArtwork } from "@/api/queries";
import type { ArtistTrack } from "@/api/types";
import { spotifyUrl } from "@/lib/spotify";

/** The side column's version: a card that scrolls on its own so it fits
 *  beside the timeline. Card's look without its padding, which ArtistDetail
 *  brings itself so its header can stick edge to edge. */
export function ArtistPanel({
    name,
    onClose,
}: {
    name: string;
    onClose: () => void;
}) {
    return (
        <section className="bg-surface ring-line max-h-[calc(100dvh-8.5rem)] overflow-y-auto rounded-2xl ring-1">
            <ArtistDetail name={name} onClose={onClose} />
        </section>
    );
}

/** The phone and tablet version: the same content in a sheet. The URL
 *  decides whether it's open, so this shows or hides the popover to match,
 *  and clears the URL when the browser closes it (Esc, tap outside). */
export function ArtistSheet({
    name,
    onClose,
}: {
    name: string | undefined;
    onClose: () => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    // Keep showing the last artist while the sheet slides away.
    const [last, setLast] = useState(name);
    if (name && name !== last) setLast(name);
    const shown = name ?? last;

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const isOpen = el.matches(":popover-open");
        if (name && !isOpen) el.showPopover();
        if (!name && isOpen) el.hidePopover();

        const onToggle = (e: Event) => {
            if ((e as ToggleEvent).newState === "closed" && name) onClose();
        };
        el.addEventListener("toggle", onToggle);
        return () => el.removeEventListener("toggle", onToggle);
    }, [name, onClose]);

    return (
        <div
            ref={ref}
            popover="auto"
            role="dialog"
            aria-label={shown ? `Tracks by ${shown}` : undefined}
            className={cx(sheetClass, "sm:max-w-md")}
        >
            {shown && <ArtistDetail name={shown} onClose={onClose} />}
        </div>
    );
}

/** Every track by one artist, in the order you found them. The header
 *  sticks to the top of whatever scrolls it (the panel or the sheet), with
 *  a solid background so tracks slide under it. */
function ArtistDetail({
    name,
    onClose,
}: {
    name: string;
    onClose: () => void;
}) {
    const res = useArtistTracks(name);
    const tracks = res.data ?? [];
    const first = tracks[0];
    const plays = tracks.reduce((n, t) => n + t.count, 0);
    const ms = tracks.reduce((n, t) => n + t.totalMs, 0);
    // The image endpoint finds an artist's picture through one of their
    // tracks.
    const art = useArtwork(
        "artists",
        first
            ? [
                  {
                      Name: name,
                      TrackName: "",
                      ArtistName: name,
                      TotalMs: ms,
                      Count: plays,
                      URI: first.uri,
                  },
              ]
            : []
    );
    const meta = art.data?.[0];

    return (
        <div>
            <div className="bg-surface border-line sticky top-0 z-10 flex items-start gap-3 border-b p-5">
                <Artwork
                    src={meta?.ImageURL}
                    kind="artist"
                    className="size-16"
                />
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold tracking-tight break-words">
                        {name}
                    </h2>
                    {first && (
                        <p className="text-ink-2 text-sm">
                            First heard {fmtDay(parseDay(first.firstListen))}{" "}
                            with {first.trackName}
                        </p>
                    )}
                    <FocusLink
                        artist={name}
                        className="text-accent-ink mt-1 inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                    >
                        View full insights
                        <ArrowRight className="size-3.5" aria-hidden />
                    </FocusLink>
                </div>
                <CloseButton onClick={onClose} />
            </div>
            <div className="px-5 pt-4 pb-5">
                <QueryState
                    isPending={res.isPending}
                    error={res.error}
                    isEmpty={!tracks.length}
                    emptyText={`No plays by ${name} in your history.`}
                    skeleton={<div className="skeleton h-48" />}
                >
                    <p className="text-ink-3 text-sm">
                        {plural(tracks.length, "track")} ·{" "}
                        {plural(plays, "play")} · {fmtDuration(ms)}, in the
                        order you found them
                    </p>
                    <ol className="divide-line -mx-2 mt-2 divide-y">
                        {tracks.map((t) => (
                            <li key={t.trackName}>
                                <TrackRow track={t} />
                            </li>
                        ))}
                    </ol>
                    {meta?.ItemURL && (
                        <a
                            href={meta.ItemURL}
                            target="_blank"
                            rel="noreferrer"
                            className={sheetActionClass}
                        >
                            Open in Spotify
                            <ExternalLink className="size-4" aria-hidden />
                        </a>
                    )}
                </QueryState>
            </div>
        </div>
    );
}

/** One track in the artist list. With a Spotify link the whole row opens
 *  it, and the icon in the gap says so: faint until hover on desktop, and
 *  always visible so it reads on touch screens too. */
function TrackRow({ track: t }: { track: ArtistTrack }) {
    const href = spotifyUrl(t.uri);
    const content = (
        <>
            <span className="tnum text-ink-3 w-24 shrink-0 text-xs">
                {fmtDay(parseDay(t.firstListen))}
            </span>
            <span className="grid w-4 shrink-0 place-items-center">
                {href && (
                    <ExternalLink
                        className="text-ink-3 group-hover:text-accent-ink size-3.5 opacity-50 transition group-hover:opacity-100"
                        aria-hidden
                    />
                )}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
                {t.trackName}
            </span>
            <span className="tnum text-ink-3 shrink-0 text-xs">
                {plural(t.count, "play")}
            </span>
        </>
    );
    const row = "flex items-center gap-2 rounded-lg px-2 py-2 text-sm";

    if (!href) return <div className={row}>{content}</div>;
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${t.trackName} in Spotify`}
            className={cx("group", rowButtonClass, row)}
        >
            {content}
        </a>
    );
}

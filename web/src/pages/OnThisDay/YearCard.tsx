import { useEffect, useRef } from "react";
import { ExternalLink } from "lucide-react";
import { StoryShareButton } from "@/components/ShareStory";
import { Card } from "@/components/ui";
import { fmtDay, fmtDuration, fmtNumber, plural } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import { spotifyUrl } from "@/lib/spotify";
import type { StoryCardData } from "@/lib/storyCard";
import type { OnThisDayYear } from "@/api/types";
import { RankList } from "./RankList";
import { PREVIEW, dateOf } from "./shared";

const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
});

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "long" });

/** "15:04" from the server, in the user's own clock style. */
function fmtClock(hhmm: string) {
    const [h, m] = hhmm.split(":").map(Number);
    return timeFmt.format(new Date(2000, 0, 1, h, m));
}

export function YearCard({
    entry,
    day,
    target,
}: {
    entry: OnThisDayYear;
    day: string;
    /** The year you came in for (from Habits): scroll to it and flash it. */
    target: boolean;
}) {
    const ref = useRef<HTMLElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!target || !el) return;
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({
            behavior: still ? "auto" : "smooth",
            block: "start",
        });
        // A one-off outline pulse. The Web Animations API needs no state or
        // keyframes in CSS; it reads the accent token at run time.
        const accent = getComputedStyle(el).getPropertyValue("--accent");
        el.animate(
            [
                { outlineColor: accent },
                { outlineColor: accent, offset: 0.6 },
                { outlineColor: "transparent" },
            ],
            { duration: 2000, easing: "ease-out" }
        );
    }, [target, day]);

    // Same query as the artist list's first rows, so it's fetched once.
    const artistArt = useArtwork("artists", entry.artists.slice(0, PREVIEW));
    const date = dateOf(day, entry.year);
    const ago = new Date().getFullYear() - entry.year;
    const { first } = entry;

    const card: StoryCardData | null = artistArt.isPending
        ? null
        : {
              scope: fmtDay(date),
              topArtist: entry.artists[0]?.Name ?? "",
              topArtists: entry.artists.slice(0, PREVIEW).map((e) => e.Name),
              topTracks: entry.tracks
                  .slice(0, PREVIEW)
                  .map((e) => e.TrackName || e.Name),
              stats: [
                  {
                      label: "Minutes listened",
                      value: fmtNumber(entry.totalMs / 60_000),
                  },
                  { label: "Songs played", value: fmtNumber(entry.plays) },
              ],
          };

    return (
        <Card
            ref={ref}
            // scroll-mt clears the sticky section nav when scrolled to.
            className="animate-rise scroll-mt-24 outline-2 outline-offset-4 outline-transparent"
        >
            <header className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="display text-4xl sm:text-5xl">
                        {entry.year}
                    </h2>
                    <p className="text-ink-3 mt-2 text-sm">
                        <span className="text-ink-2 font-medium">
                            {weekdayFmt.format(date)}
                        </span>
                        {" · "}
                        {ago <= 0 ? "This year" : `${plural(ago, "year")} ago`}
                        {" · "}
                        {fmtDuration(entry.totalMs)}
                        {" · "}
                        {plural(entry.plays, "play")}
                    </p>
                </div>
                <StoryShareButton
                    title={`Share ${fmtDay(date)}`}
                    filename={`rewrapped-${entry.year}-${day}.png`}
                    card={card}
                    imageURL={artistArt.data?.[0]?.ImageURL}
                />
            </header>

            {first.trackName && (
                <p className="text-ink-2 mt-4 text-sm">
                    Your day started at {fmtClock(first.time)} with{" "}
                    <FirstTrack name={first.trackName} uri={first.uri} /> by{" "}
                    {first.artistName}.
                </p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                <RankList
                    // Reset "Show all" when the day changes.
                    key={`${day}-tracks`}
                    title="Top tracks"
                    kind="track"
                    entries={entry.tracks}
                />
                <RankList
                    key={`${day}-artists`}
                    title="Top artists"
                    kind="artist"
                    entries={entry.artists}
                    artistTracks={entry.artistTracks}
                />
            </div>
        </Card>
    );
}

/** The day's first song, linked to Spotify when it has a track URI (local
 *  files don't). Underlined so it reads as a link mid-sentence. */
function FirstTrack({ name, uri }: { name: string; uri: string }) {
    const href = spotifyUrl(uri);
    if (!href) return <span className="text-ink font-medium">{name}</span>;
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${name} in Spotify`}
            className="text-ink decoration-line hover:text-accent-ink hover:decoration-accent font-medium underline underline-offset-4 transition-colors"
        >
            {name}
            <ExternalLink
                className="ml-1 inline size-3.5 align-[-2px]"
                aria-hidden
            />
        </a>
    );
}

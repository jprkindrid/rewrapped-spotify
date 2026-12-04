import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, Share2, X } from "lucide-react";

import { Button } from "@/components/ui";
import { sheetClass } from "@/components/sheetStyles";
import { cx } from "@/lib/cx";
import { fmtNumber, plural } from "@/lib/format";
import { useArtwork, useStreaks, useSummary } from "@/api/queries";
import { scopeLabel, useScope } from "@/state/scope";
import {
    STORY_H,
    STORY_W,
    drawStoryCard,
    loadBitmap,
    type StoryCardData,
} from "@/lib/storyCard";

/** Share button for the current scope's summary (Overview). The queries
 *  are the ones Overview already runs, so building the card is free. */
export function ShareSummaryButton() {
    const { scope } = useScope();
    const label = scopeLabel(scope);
    const summary = useSummary(5);
    const streaks = useStreaks();
    const artists = summary.data?.top_artists ?? [];
    // Same arguments as Overview's top-artists card, so this is a cache hit.
    const art = useArtwork("artists", artists);

    // Wait for streaks and artwork too (they may fail; the card then goes
    // without them) so the card isn't drawn twice.
    const s = summary.data;
    const card: StoryCardData | null =
        s && !streaks.isPending && !art.isPending
            ? {
                  scope: label,
                  topArtist: artists[0]?.Name ?? "",
                  topArtists: artists.map((e) => e.Name),
                  topTracks: (s.top_tracks ?? []).map(
                      (e) => e.TrackName || e.Name
                  ),
                  stats: [
                      {
                          label: "Minutes listened",
                          value: fmtNumber(s.total_time_listening / 60_000),
                      },
                      ...(streaks.data
                          ? [
                                {
                                    label: "Longest streak",
                                    value: plural(
                                        streaks.data.longestStreak,
                                        "day"
                                    ),
                                },
                            ]
                          : []),
                  ],
              }
            : null;

    return (
        <StoryShareButton
            title="Share your summary"
            filename={`rewrapped-${slug(label)}.png`}
            card={card}
            imageURL={art.data?.[0]?.ImageURL}
        />
    );
}

/** "Share" button that opens a sheet with a story-sized (9:16) image of
 *  `card`, ready to share, copy or download. Pass null while the data is
 *  still loading. */
export function StoryShareButton({
    title,
    filename,
    card,
    imageURL,
}: {
    title: string;
    filename: string;
    card: StoryCardData | null;
    /** The #1 artist's picture, drawn on the record. */
    imageURL?: string;
}) {
    const id = useId();
    // Mount the preview on first open and keep it, so closing doesn't throw
    // the drawn card away mid-animation.
    const [opened, setOpened] = useState(false);

    return (
        <>
            <Button size="sm" popoverTarget={id}>
                <Share2 className="size-4" aria-hidden />
                Share
            </Button>
            <div
                id={id}
                popover="auto"
                role="dialog"
                aria-label={title}
                onToggle={(e) => {
                    if (e.newState === "open") setOpened(true);
                }}
                className={cx(sheetClass, "p-4 sm:max-w-sm sm:p-5")}
            >
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-semibold">{title}</h2>
                    <button
                        type="button"
                        popoverTarget={id}
                        popoverTargetAction="hide"
                        aria-label="Close"
                        className="text-ink-3 hover:bg-raised hover:text-ink -m-2 grid size-10 cursor-pointer place-items-center rounded-md sm:-m-1 sm:size-8"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>
                {opened && (
                    <StoryPreview
                        card={card}
                        imageURL={imageURL || undefined}
                        filename={filename}
                    />
                )}
            </div>
        </>
    );
}

function StoryPreview({
    card,
    imageURL,
    filename,
}: {
    card: StoryCardData | null;
    imageURL: string | undefined;
    filename: string;
}) {
    const bitmap = useQuery({
        queryKey: ["story-bitmap", imageURL],
        queryFn: () => loadBitmap(imageURL!),
        enabled: imageURL !== undefined,
        staleTime: Infinity,
    });

    // Compare cards by value, so callers needn't memoize the object.
    const cardKey = card ? JSON.stringify(card) : null;
    const ready =
        cardKey !== null && (imageURL === undefined || !bitmap.isPending);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [blob, setBlob] = useState<Blob | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!ready || !canvas || !cardKey) return;
        drawStoryCard(
            canvas,
            JSON.parse(cardKey) as StoryCardData,
            bitmap.data ?? null
        );
        // Encode up front: navigator.share must run inside the click, and an
        // async toBlob there could outlast the browser's user-gesture window.
        let live = true;
        canvas.toBlob((b) => {
            if (live) setBlob(b);
        }, "image/png");
        return () => {
            live = false;
        };
    }, [ready, cardKey, bitmap.data]);

    const file = blob
        ? new File([blob], filename, { type: "image/png" })
        : null;
    const canShare = file !== null && !!navigator.canShare?.({ files: [file] });

    return (
        <div className="flex flex-col gap-4">
            <div className="relative mx-auto aspect-[9/16] h-[min(60dvh,560px)]">
                <canvas
                    ref={canvasRef}
                    width={STORY_W}
                    height={STORY_H}
                    aria-label={
                        card ? `Story card for ${card.scope}` : undefined
                    }
                    className={cx(
                        "size-full rounded-xl shadow-lg transition-opacity duration-300",
                        blob ? "opacity-100" : "opacity-0"
                    )}
                />
                {!blob && (
                    <div className="skeleton absolute inset-0 rounded-xl" />
                )}
            </div>
            {/* Equal columns however many buttons show (2 or 3). */}
            <div className="grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-2">
                {canShare && (
                    <Button
                        variant="primary"
                        stacked
                        onClick={() => {
                            navigator
                                .share({ files: [file], title: "My ReWrapped" })
                                .catch(() => {
                                    /* dismissed: nothing to do */
                                });
                        }}
                    >
                        <Share2 className="size-4" aria-hidden />
                        Share
                    </Button>
                )}
                {canCopyImage && <CopyButton blob={blob} />}
                <Button
                    variant={canShare ? "secondary" : "primary"}
                    stacked
                    disabled={!blob}
                    onClick={() => blob && download(blob, filename)}
                >
                    <Download className="size-4" aria-hidden />
                    Download
                </Button>
            </div>
        </div>
    );
}

// Image clipboard support: Chrome, Edge, Safari, and Firefox from 127.
// Needs a secure context (https or localhost).
const canCopyImage =
    typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;

/** Copies the PNG to the clipboard, then says so on the button for a
 *  moment. */
function CopyButton({ blob }: { blob: Blob | null }) {
    const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const copy = async () => {
        if (!blob) return;
        try {
            await navigator.clipboard.write([
                new ClipboardItem({ "image/png": blob }),
            ]);
            setStatus("copied");
        } catch {
            setStatus("failed");
        }
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setStatus("idle"), 2000);
    };

    const Icon = status === "copied" ? Check : Copy;
    return (
        <Button stacked disabled={!blob} onClick={copy}>
            <Icon className="size-4" aria-hidden />
            <span aria-live="polite">
                {status === "copied"
                    ? "Copied"
                    : status === "failed"
                      ? "Failed"
                      : "Copy"}
            </span>
        </Button>
    );
}

function download(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    // Give the browser a moment to start the download before freeing it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "summary";

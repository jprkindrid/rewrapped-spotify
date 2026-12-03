import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, Share2, X } from "lucide-react";

import { Button } from "@/components/ui";
import { sheetClass } from "@/components/sheetStyles";
import { cx } from "@/lib/cx";
import { useArtwork, useStreaks, useSummary } from "@/lib/queries";
import { scopeLabel, useScope } from "@/lib/scope";
import { STORY_H, STORY_W, drawStoryCard, loadBitmap } from "@/lib/storyCard";

/** "Share" button that opens a sheet with a story-sized (9:16) image of the
 *  current scope's summary, ready to share, copy or download. */
export function ShareStoryButton() {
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
                aria-label="Share your summary"
                onToggle={(e) => {
                    if (e.newState === "open") setOpened(true);
                }}
                className={cx(sheetClass, "p-4 sm:max-w-sm sm:p-5")}
            >
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-semibold">Share your summary</h2>
                    <button
                        type="button"
                        popoverTarget={id}
                        popoverTargetAction="hide"
                        aria-label="Close"
                        className="text-ink-3 hover:bg-raised hover:text-ink -m-1 grid size-8 cursor-pointer place-items-center rounded-md"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>
                {opened && <StoryPreview />}
            </div>
        </>
    );
}

function StoryPreview() {
    const { scope } = useScope();
    const label = scopeLabel(scope);
    const summary = useSummary(5);
    const streaks = useStreaks();
    const artists = summary.data?.top_artists ?? [];
    // Same arguments as Overview's top-artists card, so this is a cache hit.
    const art = useArtwork("artists", artists);
    const imageURL = art.data?.[0]?.ImageURL || undefined;
    const bitmap = useQuery({
        queryKey: ["story-bitmap", imageURL],
        queryFn: () => loadBitmap(imageURL!),
        enabled: imageURL !== undefined,
        staleTime: Infinity,
    });

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [blob, setBlob] = useState<Blob | null>(null);

    // Draw once everything the card shows has settled. Artwork and streaks
    // are optional: if they fail, the card draws without them.
    const ready =
        summary.data !== undefined &&
        !streaks.isPending &&
        !art.isPending &&
        (imageURL === undefined || !bitmap.isPending);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!ready || !canvas || !summary.data) return;
        const s = summary.data;
        const top = s.top_artists ?? [];
        drawStoryCard(
            canvas,
            {
                scope: label,
                topArtist: top[0]?.Name ?? "",
                topArtists: top.map((e) => e.Name),
                topTracks: (s.top_tracks ?? []).map(
                    (e) => e.TrackName || e.Name
                ),
                minutes: Math.round(s.total_time_listening / 60_000),
                streakDays: streaks.data?.longestStreak ?? null,
            },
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
    }, [ready, summary.data, streaks.data, bitmap.data, label]);

    if (summary.error) {
        return (
            <p className="text-danger text-sm">
                Couldn’t load your summary to make the card.
            </p>
        );
    }

    const filename = `rewrapped-${slug(label)}.png`;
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
                    aria-label={`Story card for ${label}`}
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

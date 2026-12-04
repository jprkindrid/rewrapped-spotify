import { useRef, useState, type DragEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
    CircleCheck,
    LoaderCircle,
    FileArchive,
    FileJson,
    Trash2,
    UploadCloud,
} from "lucide-react";

import { SiteHeader } from "@/app/SiteHeader";
import { buttonClass } from "@/components/buttonClass";
import { Button, Card, Notice } from "@/components/ui";
import * as authApi from "@/api/auth";
import { uploadFiles } from "@/api/upload";
import { cx } from "@/lib/cx";
import { useSession } from "@/state/session";
import { useIsTouch } from "@/lib/useMediaQuery";

type Phase =
    | { kind: "idle" }
    | { kind: "sending"; progress: number }
    | { kind: "processing" }
    | { kind: "done" };

const accepted = (f: File) => /\.(json|zip)$/i.test(f.name);

function fmtBytes(n: number) {
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function UploadPage() {
    const { session, signIn } = useSession();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const input = useRef<HTMLInputElement>(null);
    const touch = useIsTouch();

    const [files, setFiles] = useState<File[]>([]);
    const [dragging, setDragging] = useState(false);
    const [phase, setPhase] = useState<Phase>({ kind: "idle" });
    const [error, setError] = useState("");
    const [skipped, setSkipped] = useState<string[]>([]);

    const add = (list: FileList | null) => {
        if (!list) return;
        const incoming = [...list];
        setSkipped(incoming.filter((f) => !accepted(f)).map((f) => f.name));
        setFiles((prev) => {
            const names = new Set(prev.map((f) => f.name));
            return [
                ...prev,
                ...incoming.filter((f) => accepted(f) && !names.has(f.name)),
            ];
        });
        setError("");
    };

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setDragging(false);
        add(e.dataTransfer.files);
    };

    const send = async () => {
        setError("");
        try {
            // Signed out or in the demo? Start a guest session first, so
            // uploading is never blocked on making an account.
            let token = session.status === "user" ? session.token : null;
            if (!token) {
                token = (await authApi.guest()).token;
                signIn(token);
            }
            setPhase({ kind: "sending", progress: 0 });
            await uploadFiles(token, files, (p) =>
                setPhase(
                    p >= 1
                        ? { kind: "processing" }
                        : { kind: "sending", progress: p }
                )
            );
            // Everything cached was computed from the old data.
            queryClient.clear();
            setPhase({ kind: "done" });
            setTimeout(() => navigate({ to: "/you" }), 900);
        } catch (e) {
            setError((e as Error).message);
            setPhase({ kind: "idle" });
        }
    };

    const total = files.reduce((n, f) => n + f.size, 0);
    const working = phase.kind === "sending" || phase.kind === "processing";
    const replacing = session.status === "user";

    return (
        <div className="min-h-dvh pb-24">
            <SiteHeader />
            <main className="mx-auto max-w-2xl px-4 pt-8 sm:px-6">
                <h1 className="display text-5xl sm:text-6xl">
                    Bring your history.
                </h1>
                <p className="text-ink-2 mt-4">
                    Drop the zip from Spotify’s{" "}
                    <strong className="text-ink font-semibold">
                        Extended streaming history
                    </strong>{" "}
                    download, or the{" "}
                    <code className="bg-raised rounded px-1 text-sm">
                        Streaming_History_Audio_*.json
                    </code>{" "}
                    files inside it.{" "}
                    <a
                        href="https://www.spotify.com/account/privacy/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-ink font-medium underline underline-offset-2"
                    >
                        Request it here
                    </a>
                    .
                </p>

                <Card className="mt-8 p-3 sm:p-3">
                    {phase.kind === "done" ? (
                        <div className="animate-fade grid min-h-64 place-items-center text-center">
                            <div>
                                <CircleCheck
                                    className="text-accent-ink mx-auto size-12"
                                    aria-hidden
                                />
                                <p className="mt-3 text-lg font-semibold">
                                    Done. Taking you to your stats…
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <button
                                type="button"
                                disabled={working}
                                onClick={() => input.current?.click()}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragging(true);
                                }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={onDrop}
                                className={cx(
                                    "grid min-h-56 w-full place-items-center rounded-2xl border-2 border-dashed p-6 text-center transition",
                                    dragging
                                        ? "border-accent bg-accent/8"
                                        : "border-line hover:border-axis hover:bg-raised/40"
                                )}
                            >
                                <div>
                                    <UploadCloud
                                        className={cx(
                                            "mx-auto size-10 transition",
                                            dragging
                                                ? "text-accent-ink"
                                                : "text-ink-3"
                                        )}
                                        aria-hidden
                                    />
                                    <p className="mt-3 font-semibold">
                                        {touch
                                            ? "Tap to choose files"
                                            : "Drop files here, or click to choose"}
                                    </p>
                                    <p className="text-ink-3 mt-1 text-sm">
                                        .zip or .json, several files at once
                                    </p>
                                </div>
                            </button>
                            <input
                                ref={input}
                                type="file"
                                accept=".json,.zip,application/json,application/zip"
                                multiple
                                hidden
                                onChange={(e) => {
                                    add(e.target.files);
                                    e.target.value = "";
                                }}
                            />

                            {files.length > 0 && (
                                <ul className="mt-3 flex flex-col gap-1">
                                    {files.map((f) => {
                                        const Icon = /\.zip$/i.test(f.name)
                                            ? FileArchive
                                            : FileJson;
                                        return (
                                            <li
                                                key={f.name}
                                                className="hover:bg-raised/50 flex items-center gap-3 rounded-xl px-3 py-2"
                                            >
                                                <Icon
                                                    className="text-ink-3 size-5 shrink-0"
                                                    aria-hidden
                                                />
                                                <span className="min-w-0 flex-1 truncate text-sm">
                                                    {f.name}
                                                </span>
                                                <span className="tnum text-ink-3 text-xs">
                                                    {fmtBytes(f.size)}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={working}
                                                    onClick={() =>
                                                        setFiles((fs) =>
                                                            fs.filter(
                                                                (x) => x !== f
                                                            )
                                                        )
                                                    }
                                                    className="text-ink-3 hover:bg-raised hover:text-danger -my-1 grid size-9 shrink-0 place-items-center rounded-md sm:my-0 sm:size-7"
                                                    aria-label={`Remove ${f.name}`}
                                                >
                                                    <Trash2
                                                        className="size-4"
                                                        aria-hidden
                                                    />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}

                            <div className="flex flex-col gap-3 p-3">
                                {skipped.length > 0 && (
                                    <Notice tone="info">
                                        Skipped {skipped.join(", ")}: only .zip
                                        and .json files are read.
                                    </Notice>
                                )}
                                {error && <Notice>{error}</Notice>}
                                {working && <Progress phase={phase} />}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-ink-3 text-xs">
                                        {files.length > 0
                                            ? `${files.length} file${files.length === 1 ? "" : "s"}, ${fmtBytes(total)}`
                                            : replacing
                                              ? "Uploading replaces your current data."
                                              : "You’ll start as a guest. Save to an account any time."}
                                    </p>
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        disabled={!files.length}
                                        busy={working}
                                        onClick={send}
                                    >
                                        {replacing
                                            ? "Upload & replace"
                                            : "Upload"}
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </Card>

                {session.status !== "signed-out" && phase.kind === "idle" && (
                    <p className="text-ink-3 mt-6 text-center text-sm">
                        <Link to="/you" className={buttonClass("ghost", "sm")}>
                            Skip, go to your stats
                        </Link>
                    </p>
                )}
            </main>
        </div>
    );
}

function Progress({ phase }: { phase: Phase }) {
    const sending = phase.kind === "sending";
    const pct = sending ? Math.round(phase.progress * 100) : 100;
    return (
        <div>
            <div className="text-ink-2 mb-2 flex justify-between text-xs">
                <span className="flex items-center gap-2">
                    {!sending && (
                        <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden
                        />
                    )}
                    {sending
                        ? "Uploading…"
                        : "Reading your history. Big files take a minute."}
                </span>
                {sending && <span className="tnum">{pct}%</span>}
            </div>
            <div
                className="bg-raised h-2 overflow-hidden rounded-full"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={sending ? pct : undefined}
                aria-label="Upload progress"
            >
                {/* scaleX instead of width: transforms don't force a re-layout every frame. */}
                <div
                    className="bg-accent h-full origin-left rounded-full transition-transform"
                    style={{ transform: `scaleX(${pct / 100})` }}
                />
            </div>
        </div>
    );
}

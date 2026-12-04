import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Upload } from "lucide-react";

import { buttonClass } from "@/components/buttonClass";
import { ApiError } from "@/api/request";

/** One consistent treatment for loading, failure and "nothing here", so
 *  every chart and list behaves the same way. */
export function QueryState({
    isPending,
    error,
    isEmpty,
    emptyText = "Nothing in this time range. Try widening it.",
    skeleton,
    children,
}: {
    isPending: boolean;
    error: unknown;
    isEmpty?: boolean;
    emptyText?: string;
    skeleton: ReactNode;
    children: ReactNode;
}) {
    if (error) return <ErrorBlock error={error} />;
    if (isPending) return <>{skeleton}</>;
    if (isEmpty) {
        return (
            <div className="bg-raised/50 text-ink-3 grid min-h-40 place-items-center rounded-2xl p-6 text-center text-sm">
                {emptyText}
            </div>
        );
    }
    return <>{children}</>;
}

export function ErrorBlock({ error }: { error: unknown }) {
    // The server answers 404 when this user hasn't uploaded anything yet.
    if (error instanceof ApiError && error.status === 404) {
        return (
            <div className="bg-raised/50 grid min-h-40 place-items-center gap-3 rounded-2xl p-6 text-center">
                <p className="text-ink-2 text-sm">No listening history yet.</p>
                <Link to="/upload" className={buttonClass("primary", "sm")}>
                    <Upload className="size-4" aria-hidden /> Upload your data
                </Link>
            </div>
        );
    }
    const msg =
        error instanceof Error ? error.message : "Something went wrong.";
    return (
        <div
            role="alert"
            className="bg-danger/8 text-danger grid min-h-40 place-items-center rounded-2xl p-6 text-center text-sm"
        >
            {msg}
        </div>
    );
}

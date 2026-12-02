import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/buttonClass";

export function NotFound() {
    return (
        <main className="grid min-h-dvh place-items-center p-6 text-center">
            <div>
                <p className="display text-ink-3 text-8xl">404</p>
                <p className="text-ink-2 mt-4">
                    That track isn't on this record.
                </p>
                <Link
                    to="/"
                    className={buttonClass("secondary", "md") + " mt-6"}
                >
                    Back to the start
                </Link>
            </div>
        </main>
    );
}

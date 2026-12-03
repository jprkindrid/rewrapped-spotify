import { Link, Navigate, Outlet, useMatchRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";

import { ScopeBar } from "@/components/ScopeBar";
import { SiteHeader } from "@/components/SiteHeader";
import { cx } from "@/lib/cx";
import { fmtDay } from "@/lib/format";
import { useSession } from "@/lib/session";

const tabs = [
    { to: "/you", label: "Overview", exact: true },
    { to: "/you/top", label: "Top" },
    { to: "/you/trends", label: "Trends" },
    { to: "/you/habits", label: "Habits" },
    { to: "/you/discovery", label: "Discovery" },
    { to: "/you/on-this-day", label: "On this day" },
] as const;

export function YouLayout() {
    const { session } = useSession();
    // On this day compares every year, so the range filter doesn't apply.
    const matchRoute = useMatchRoute();
    const showScope = !matchRoute({ to: "/you/on-this-day" });
    // Signing out from inside the app: leave immediately.
    if (session.status === "signed-out") return <Navigate to="/" />;

    return (
        <div className="min-h-dvh pb-24">
            <Banner />
            <SiteHeader />
            <div className="border-line bg-page/85 sticky top-0 z-20 border-b backdrop-blur-md">
                <div className="mx-auto max-w-6xl px-4 sm:px-6">
                    <nav
                        aria-label="Sections"
                        className="-mx-1 flex [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden px-1 pt-1"
                    >
                        {tabs.map((t) => (
                            <Link
                                key={t.to}
                                to={t.to}
                                search={true}
                                activeOptions={{
                                    exact: "exact" in t,
                                    includeSearch: false,
                                }}
                                className="group text-ink-3 hover:text-ink data-[status=active]:text-ink relative shrink-0 px-3 py-3 text-sm font-medium transition"
                            >
                                {t.label}
                                <span className="bg-accent absolute inset-x-3 bottom-0 h-0.5 scale-x-0 rounded-full transition group-data-[status=active]:scale-x-100" />
                            </Link>
                        ))}
                    </nav>
                </div>
            </div>
            <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                {showScope && <ScopeBar />}
                <div className={showScope ? "mt-6" : undefined}>
                    <Outlet />
                </div>
            </main>
        </div>
    );
}

function Banner() {
    const { session } = useSession();
    const base =
        "flex items-center justify-center gap-2 px-4 py-2 text-center text-sm";
    if (session.status === "demo") {
        return (
            <div className={cx(base, "bg-accent text-on-accent")}>
                <span>
                    Demo data courtesy of{" "}
                    <a
                        href="https://github.com/jprkindrid"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline underline-offset-2"
                    >
                        jprkindrid
                    </a>
                    .
                </span>
                <Link
                    to="/"
                    className="font-semibold underline underline-offset-2"
                >
                    Try it with yours
                </Link>
            </div>
        );
    }
    if (session.status === "user" && session.claims.guest) {
        return (
            <div className={cx(base, "bg-raised text-ink-2")}>
                <Info className="size-4 shrink-0" aria-hidden />
                Guest data is deleted after{" "}
                {fmtDay(new Date(session.claims.exp * 1000))}.
                <Link
                    to="/account"
                    className="text-ink font-semibold underline underline-offset-2"
                >
                    Keep it
                </Link>
            </div>
        );
    }
    return null;
}

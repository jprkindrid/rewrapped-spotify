import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
    ChevronDown,
    LogOut,
    Monitor,
    Moon,
    Sun,
    Upload,
    UserRound,
} from "lucide-react";

import { cx } from "@/lib/cx";
import { useSession } from "@/state/session";
import { useTheme, type ThemeChoice } from "@/state/theme";

export function Logo() {
    return (
        <Link
            to="/"
            className="flex items-center gap-2 font-bold tracking-tight"
            aria-label="ReWrapped home"
        >
            <span
                className="bg-accent text-on-accent grid size-7 place-items-center rounded-full"
                aria-hidden
            >
                {/* a record: grooves + label */}
                <svg viewBox="0 0 24 24" className="size-5">
                    <circle
                        cx="12"
                        cy="12"
                        r="8.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        opacity=".55"
                    />
                    <circle
                        cx="12"
                        cy="12"
                        r="5.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        opacity=".55"
                    />
                    <circle cx="12" cy="12" r="2.4" fill="currentColor" />
                </svg>
            </span>
            <span className="text-[17px]">ReWrapped</span>
        </Link>
    );
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
    return (
        <header className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
            <Logo />
            <div className="flex-1">{children}</div>
            <ThemeToggle />
            <AccountMenu />
        </header>
    );
}

const themes: { value: ThemeChoice; icon: typeof Sun; label: string }[] = [
    { value: "light", icon: Sun, label: "Light" },
    { value: "system", icon: Monitor, label: "System" },
    { value: "dark", icon: Moon, label: "Dark" },
];

export function ThemeToggle() {
    const { choice, setChoice } = useTheme();
    const idx = themes.findIndex((t) => t.value === choice);
    const current = themes[idx];
    const next = themes[(idx + 1) % themes.length];
    const Icon = current.icon;
    return (
        <button
            type="button"
            onClick={() => setChoice(next.value)}
            className="text-ink-2 hover:bg-raised hover:text-ink grid size-9 place-items-center rounded-lg transition-colors"
            aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
            title={`Theme: ${current.label}`}
        >
            <Icon className="size-[18px]" aria-hidden />
        </button>
    );
}

function AccountMenu() {
    const { session, signOut } = useSession();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);

    // Close on outside click or Escape.
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!root.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) =>
            e.key === "Escape" && setOpen(false);
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    if (session.status === "signed-out") return null;

    const name =
        session.status === "demo"
            ? "Demo"
            : session.claims.guest
              ? "Guest"
              : (session.claims.display_name ?? "You");

    const leave = () => {
        signOut();
        navigate({ to: "/" });
    };

    const item =
        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-raised hover:text-ink";

    return (
        <div ref={root} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-haspopup="menu"
                className="bg-raised hover:ring-line flex h-9 max-w-44 items-center gap-2 rounded-lg pr-3 pl-1 text-sm font-medium transition hover:ring-1"
            >
                <span
                    className="bg-surface grid size-7 place-items-center rounded-md text-xs font-semibold"
                    aria-hidden
                >
                    {name.slice(0, 1)}
                </span>
                <span className="truncate">{name}</span>
                <ChevronDown
                    className={cx(
                        "text-ink-3 size-4 shrink-0 transition",
                        open && "rotate-180"
                    )}
                    aria-hidden
                />
            </button>
            {open && (
                <div
                    role="menu"
                    className="animate-fade bg-surface ring-line absolute right-0 z-30 mt-2 w-56 rounded-2xl p-2 shadow-xl ring-1"
                    onClick={() => setOpen(false)}
                >
                    {session.status === "user" && (
                        <>
                            <Link
                                to="/account"
                                role="menuitem"
                                className={item}
                            >
                                <UserRound className="size-4" aria-hidden />
                                {session.claims.guest
                                    ? "Save your data"
                                    : "Account"}
                            </Link>
                            <Link to="/upload" role="menuitem" className={item}>
                                <Upload className="size-4" aria-hidden /> Upload
                                new data
                            </Link>
                        </>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={leave}
                        className={item}
                    >
                        <LogOut className="size-4" aria-hidden />
                        {session.status === "demo" ? "Exit demo" : "Sign out"}
                    </button>
                </div>
            )}
        </div>
    );
}

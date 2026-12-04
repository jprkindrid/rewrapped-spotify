import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Code2, ShieldCheck } from "lucide-react";
import { buttonClass } from "@/components/buttonClass";
import { SiteHeader } from "@/app/SiteHeader";
import { Button, Notice } from "@/components/ui";
import { YearRecord, type YearGroove } from "@/charts/YearRecord";
import * as authApi from "@/api/auth";
import { DEMO_KEY } from "@/api/request";
import { useSession } from "@/state/session";
import { useIsTouch } from "@/lib/useMediaQuery";
import { AuthPanel } from "./AuthPanel";
import { HowItWorks } from "./HowItWorks";
import { type Panel } from "./shared";

/** Illustrative only, and labelled as such on the page. */
const EXAMPLE_YEARS: YearGroove[] = [
    { year: 2016, hours: 140, top: "Glass Harbor" },
    { year: 2017, hours: 230, top: "Glass Harbor" },
    { year: 2018, hours: 360, top: "Lorna Vale" },
    { year: 2019, hours: 470, top: "Night Atlas" },
    { year: 2020, hours: 690, top: "Night Atlas" },
    { year: 2021, hours: 610, top: "Juno Reyes" },
    { year: 2022, hours: 540, top: "Mirela" },
    { year: 2023, hours: 720, top: "Lorna Vale" },
    { year: 2024, hours: 655, top: "Hollow Pines" },
    { year: 2025, hours: 780, top: "Mirela" },
].map((y) => ({
    year: y.year,
    totalMs: y.hours * 3_600_000,
    note: `Top: ${y.top}`,
}));

export function Landing() {
    const touch = useIsTouch();
    const { session, signIn, startDemo, signOut } = useSession();
    const navigate = useNavigate();
    const signedIn = session.status !== "signed-out";
    const [panel, setPanel] = useState<Panel>("record");
    const [sentMsg, setSentMsg] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const guest = async () => {
        setBusy(true);
        setError("");
        try {
            const { token } = await authApi.guest();
            signIn(token);
            navigate({ to: "/upload" });
        } catch (e) {
            setError((e as Error).message);
            setBusy(false);
        }
    };

    return (
        <div className="min-h-dvh overflow-x-clip">
            <SiteHeader />

            <main className="mx-auto max-w-6xl px-4 sm:px-6">
                <section className="grid grid-cols-1 items-center gap-12 pt-8 pb-20 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16 lg:pt-0">
                    <div className="animate-rise">
                        <h1 className="display text-[clamp(3rem,7.5vw,5.75rem)]">
                            Every play, not just this year’s
                        </h1>
                        <p className="text-ink-2 mt-6 max-w-lg text-lg">
                            Wrapped shows you one year, once a year. Upload your
                            full streaming history and explore all of it: how
                            your taste moved, when you listen, and the day you
                            first heard the artist you can’t stop playing.
                        </p>

                        {session.status === "demo" ? (
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link
                                    to="/you"
                                    className={buttonClass("primary", "lg")}
                                >
                                    Enter demo
                                </Link>
                                <Button size="lg" onClick={signOut}>
                                    Exit demo
                                </Button>
                            </div>
                        ) : signedIn ? (
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link
                                    to="/you"
                                    className={buttonClass("primary", "lg")}
                                >
                                    Open your stats
                                </Link>
                                {session.status === "user" && (
                                    <Link
                                        to="/upload"
                                        className={buttonClass(
                                            "secondary",
                                            "lg"
                                        )}
                                    >
                                        Upload new data
                                    </Link>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="mt-8 flex flex-wrap gap-3">
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        busy={busy}
                                        onClick={guest}
                                    >
                                        Start as a guest
                                    </Button>
                                    {DEMO_KEY && (
                                        <Button
                                            size="lg"
                                            onClick={() => {
                                                startDemo();
                                                navigate({ to: "/you" });
                                            }}
                                        >
                                            Enter demo
                                        </Button>
                                    )}
                                </div>
                                {error && (
                                    <div className="mt-4 max-w-md">
                                        <Notice>{error}</Notice>
                                    </div>
                                )}
                                <p className="text-ink-3 mt-6 text-sm">
                                    Have an account?{" "}
                                    <button
                                        type="button"
                                        onClick={() => setPanel("signin")}
                                        className="text-ink font-medium underline underline-offset-4"
                                    >
                                        Sign in
                                    </button>{" "}
                                    or{" "}
                                    <button
                                        type="button"
                                        onClick={() => setPanel("register")}
                                        className="text-ink font-medium underline underline-offset-4"
                                    >
                                        create one
                                    </button>
                                    . Guest data is deleted after 7 days.
                                </p>
                            </>
                        )}
                    </div>

                    <div>
                        {panel === "record" || signedIn ? (
                            <figure>
                                <YearRecord years={EXAMPLE_YEARS} size={440} />
                                <figcaption className="text-ink-3 mt-4 text-center text-sm">
                                    Example: ten years of listening, one groove
                                    per year, the first year on the outside.
                                    {touch ? "Tap" : "Point at"} a groove.
                                </figcaption>
                            </figure>
                        ) : (
                            <AuthPanel
                                panel={panel}
                                setPanel={setPanel}
                                sentMsg={sentMsg}
                                setSentMsg={setSentMsg}
                            />
                        )}
                    </div>
                </section>

                <HowItWorks />
            </main>

            <footer className="border-line text-ink-3 mx-auto mt-24 flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t px-4 py-8 text-sm sm:px-6">
                <p className="flex items-center gap-2">
                    <ShieldCheck className="size-4" aria-hidden />
                    Not affiliated with Spotify. Delete your data any time.
                </p>
                <a
                    href="https://github.com/jprkindrid/rewrapped-spotify"
                    className="hover:text-ink inline-flex items-center gap-2"
                    target="_blank"
                    rel="noreferrer"
                >
                    <Code2 className="size-4" aria-hidden /> Source on GitHub
                </a>
            </footer>
        </div>
    );
}

import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Code2, Mail, ShieldCheck } from "lucide-react";

import { buttonClass } from "@/components/buttonClass";
import { SiteHeader } from "@/components/SiteHeader";
import { Button, Card, Field, Notice } from "@/components/ui";
import { YearRecord, type YearGroove } from "@/charts/YearRecord";
import { DEMO_KEY, authApi } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useIsTouch } from "@/lib/useMediaQuery";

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

type Panel = "record" | "signin" | "register" | "link" | "reset" | "sent";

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

/* ----------------------------------------------------------- auth panel -- */

function AuthPanel({
    panel,
    setPanel,
    sentMsg,
    setSentMsg,
}: {
    panel: Panel;
    setPanel: (p: Panel) => void;
    sentMsg: string;
    setSentMsg: (m: string) => void;
}) {
    const config = useQuery({
        queryKey: ["auth-config"],
        queryFn: authApi.config,
        staleTime: Infinity,
    });
    const emailEnabled = config.data?.email_enabled ?? false;

    return (
        <Card className="animate-fade p-6 sm:p-8">
            {panel !== "sent" && (
                <button
                    type="button"
                    onClick={() => setPanel("record")}
                    className="text-ink-3 hover:text-ink mb-4 inline-flex items-center gap-1 text-sm"
                >
                    <ArrowLeft className="size-4" aria-hidden /> Back
                </button>
            )}
            {panel === "signin" && (
                <SignIn setMode={setPanel} emailEnabled={emailEnabled} />
            )}
            {panel === "register" && <Register />}
            {(panel === "link" || panel === "reset") && (
                <EmailLink
                    purpose={panel === "link" ? "login" : "reset"}
                    onSent={(m) => {
                        setSentMsg(m);
                        setPanel("sent");
                    }}
                />
            )}
            {panel === "sent" && (
                <div className="py-6 text-center">
                    <Mail
                        className="text-accent-ink mx-auto size-10"
                        aria-hidden
                    />
                    <h2 className="mt-4 text-xl font-semibold">
                        Check your inbox
                    </h2>
                    <p className="text-ink-2 mt-2 text-sm">{sentMsg}</p>
                    <Button
                        variant="ghost"
                        className="mt-6"
                        onClick={() => setPanel("record")}
                    >
                        Done
                    </Button>
                </div>
            )}
        </Card>
    );
}

function useSubmit(fn: () => Promise<void>) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            await fn();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };
    return { busy, error, submit };
}

function SignIn({
    setMode,
    emailEnabled,
}: {
    setMode: (m: Panel) => void;
    emailEnabled: boolean;
}) {
    const { signIn } = useSession();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const { busy, error, submit } = useSubmit(async () => {
        const { token } = await authApi.login(email, password);
        signIn(token);
        navigate({ to: "/you" });
    });

    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold tracking-tight">
                Welcome back
            </h2>
            <Field
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
            />
            <Field
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
            />
            {error && <Notice>{error}</Notice>}
            <Button type="submit" variant="primary" size="lg" busy={busy}>
                Sign in
            </Button>
            {emailEnabled && (
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <button
                        type="button"
                        className="text-ink-2 hover:text-ink"
                        onClick={() => setMode("link")}
                    >
                        Email me a sign-in link
                    </button>
                    <button
                        type="button"
                        className="text-ink-3 hover:text-ink"
                        onClick={() => setMode("reset")}
                    >
                        Forgot password?
                    </button>
                </div>
            )}
        </form>
    );
}

function Register() {
    const { signIn } = useSession();
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const { busy, error, submit } = useSubmit(async () => {
        const { token } = await authApi.register(email, password, name);
        signIn(token);
        navigate({ to: "/upload" });
    });

    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold tracking-tight">
                Create an account
            </h2>
            <Field
                label="Name"
                hint="Optional. Shown only to you."
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
            />
            <Field
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
            />
            <Field
                label="Password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                hint="At least 8 characters."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
            />
            {error && <Notice>{error}</Notice>}
            <Button type="submit" variant="primary" size="lg" busy={busy}>
                Create account
            </Button>
        </form>
    );
}

function EmailLink({
    purpose,
    onSent,
}: {
    purpose: "login" | "reset";
    onSent: (msg: string) => void;
}) {
    const [email, setEmail] = useState("");
    const { busy, error, submit } = useSubmit(async () => {
        const { message } = await authApi.emailLink(email, purpose);
        onSent(message);
    });
    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold tracking-tight">
                {purpose === "login"
                    ? "Sign in by email"
                    : "Reset your password"}
            </h2>
            <p className="text-ink-2 -mt-2 text-sm">
                {purpose === "login"
                    ? "We’ll send a one-time link. No password needed."
                    : "We’ll send a link to choose a new password."}
            </p>
            <Field
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
            />
            {error && <Notice>{error}</Notice>}
            <Button type="submit" variant="primary" size="lg" busy={busy}>
                Send link
            </Button>
        </form>
    );
}

function HowItWorks() {
    const steps = [
        {
            title: "Ask Spotify for your history",
            body: (
                <>
                    On Spotify’s{" "}
                    <a
                        href="https://www.spotify.com/account/privacy/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-ink font-medium underline underline-offset-2"
                    >
                        privacy page
                    </a>
                    , request{" "}
                    <strong className="text-ink font-semibold">
                        Extended streaming history
                    </strong>
                    . It arrives by email, usually within a few days.
                </>
            ),
        },
        {
            title: "Drop in the zip",
            body: "Upload the whole download, or just the Streaming_History_Audio JSON files inside.",
        },
        {
            title: "Explore every play",
            body: "Pick a year or any date range, and rank by plays or by time listened.",
        },
    ];
    return (
        <section aria-labelledby="how" className="border-line border-t py-16">
            <h2 id="how" className="text-2xl font-semibold tracking-tight">
                How it works
            </h2>
            <ol className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
                {steps.map((s, i) => (
                    <li key={s.title}>
                        <span className="tnum text-accent-ink text-sm font-semibold">
                            Step {i + 1}
                        </span>
                        <h3 className="mt-2 text-lg font-semibold tracking-tight">
                            {s.title}
                        </h3>
                        <p className="text-ink-2 mt-2 text-sm leading-relaxed">
                            {s.body}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}

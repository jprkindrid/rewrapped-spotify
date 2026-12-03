import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { Button, Card, Field, Notice } from "@/components/ui";
import { accountApi, authApi } from "@/lib/api";
import { fmtDay } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { SessionClaims } from "@/lib/types";

/** Runs an async action for a form, tracking busy/error/success. */
function useAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState("");
    const run = (fn: () => Promise<string | void>) => async (e?: FormEvent) => {
        e?.preventDefault();
        setBusy(true);
        setError("");
        setDone("");
        try {
            const msg = await fn();
            if (msg) setDone(msg);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };
    return { busy, error, done, run };
}

function Section({
    id,
    title,
    description,
    children,
}: {
    id?: string;
    title: string;
    description?: ReactNode;
    children: ReactNode;
}) {
    return (
        <Card>
            <div
                id={id}
                className="grid scroll-mt-24 grid-cols-1 gap-6 md:grid-cols-[14rem_minmax(0,1fr)]"
            >
                <div>
                    <h2 className="font-semibold tracking-tight">{title}</h2>
                    {description && (
                        <p className="text-ink-3 mt-1 text-sm">{description}</p>
                    )}
                </div>
                <div className="flex max-w-md flex-col gap-4">{children}</div>
            </div>
        </Card>
    );
}

export function AccountPage() {
    const { session } = useSession();

    // Jump to #password when arriving from a reset link.
    useEffect(() => {
        if (location.hash)
            document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }, []);

    if (session.status !== "user") return null;
    const { token, claims } = session;

    return (
        <div className="min-h-dvh pb-24">
            <SiteHeader />
            <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
                <Link
                    to="/you"
                    className="text-ink-3 hover:text-ink inline-flex items-center gap-1 text-sm"
                >
                    <ArrowLeft className="size-4" aria-hidden /> Back to your
                    stats
                </Link>
                <h1 className="display mt-4 text-5xl">
                    {claims.guest ? "Keep your data" : "Account"}
                </h1>
                <p className="text-ink-2 mt-2">
                    {claims.guest
                        ? `You're a guest. Your upload is deleted after ${fmtDay(new Date(claims.exp * 1000))} unless you save it.`
                        : `Signed in as ${claims.display_name ?? "you"}.`}
                </p>

                <div className="mt-8 flex flex-col gap-4">
                    {claims.guest ? (
                        <ClaimGuest token={token} />
                    ) : (
                        <>
                            {claims.pwreset && (
                                <Notice tone="info">
                                    You opened a password reset link. Choose a
                                    new password below within 15 minutes.
                                </Notice>
                            )}
                            <DisplayName
                                token={token}
                                current={claims.display_name ?? ""}
                            />
                            <Password token={token} claims={claims} />
                            <Email
                                token={token}
                                hasPassword={!!claims.has_password}
                            />
                        </>
                    )}
                    <Danger token={token} guest={!!claims.guest} />
                </div>
            </main>
        </div>
    );
}

function ClaimGuest({ token }: { token: string }) {
    const { signIn } = useSession();
    const config = useQuery({
        queryKey: ["auth-config"],
        queryFn: authApi.config,
        staleTime: Infinity,
    });
    const emailEnabled = config.data?.email_enabled ?? false;
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const { busy, error, done, run } = useAction();

    return (
        <Section
            title="Save to an account"
            description={
                emailEnabled
                    ? "Add a password to sign in right away, or leave it empty and confirm by email."
                    : "Choose an email and password to keep your data."
            }
        >
            <form
                onSubmit={run(async () => {
                    const res = await accountApi(token).claim(
                        email,
                        password,
                        name
                    );
                    if (res.token) {
                        signIn(res.token);
                        return "Saved. Your data now belongs to your account.";
                    }
                    return res.message;
                })}
                className="flex flex-col gap-4"
            >
                <Field
                    label="Email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <Field
                    label={emailEnabled ? "Password (optional)" : "Password"}
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required={!emailEnabled}
                    hint="At least 8 characters."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <Field
                    label="Name (optional)"
                    autoComplete="nickname"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                {error && <Notice>{error}</Notice>}
                {done && <Notice tone="success">{done}</Notice>}
                <Button
                    type="submit"
                    variant="primary"
                    busy={busy}
                    className="self-start"
                >
                    {password || !emailEnabled
                        ? "Save my data"
                        : "Email me a confirmation link"}
                </Button>
            </form>
        </Section>
    );
}

function DisplayName({ token, current }: { token: string; current: string }) {
    const { signIn } = useSession();
    const [name, setName] = useState(current);
    const { busy, error, done, run } = useAction();
    return (
        <Section
            title="Name"
            description="Shown in the menu. Leave empty to use your email."
        >
            <form
                onSubmit={run(async () => {
                    signIn(
                        (await accountApi(token).updateDisplayName(name)).token
                    );
                    return "Saved.";
                })}
                className="flex flex-col gap-4"
            >
                <Field
                    label="Display name"
                    autoComplete="nickname"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                {error && <Notice>{error}</Notice>}
                {done && <Notice tone="success">{done}</Notice>}
                <Button type="submit" busy={busy} className="self-start">
                    Save name
                </Button>
            </form>
        </Section>
    );
}

function Password({ token, claims }: { token: string; claims: SessionClaims }) {
    const { signIn } = useSession();
    const needCurrent = !!claims.has_password && !claims.pwreset;
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const { busy, error, done, run } = useAction();
    return (
        <Section
            id="password"
            title={claims.has_password ? "Password" : "Set a password"}
            description="Changing it signs you out everywhere else."
        >
            <form
                onSubmit={run(async () => {
                    signIn(
                        (await accountApi(token).updatePassword(current, next))
                            .token
                    );
                    setCurrent("");
                    setNext("");
                    return "Password updated.";
                })}
                className="flex flex-col gap-4"
            >
                {needCurrent && (
                    <Field
                        label="Current password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={current}
                        onChange={(e) => setCurrent(e.target.value)}
                    />
                )}
                <Field
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    hint="At least 8 characters."
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                />
                {error && <Notice>{error}</Notice>}
                {done && <Notice tone="success">{done}</Notice>}
                <Button type="submit" busy={busy} className="self-start">
                    {claims.has_password ? "Change password" : "Set password"}
                </Button>
            </form>
        </Section>
    );
}

function Email({
    token,
    hasPassword,
}: {
    token: string;
    hasPassword: boolean;
}) {
    const { signIn } = useSession();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const { busy, error, done, run } = useAction();
    return (
        <Section title="Email" description="Where sign-in and reset links go.">
            {!hasPassword ? (
                <Notice tone="info">
                    Set a password first. It’s needed to confirm an email
                    change.
                </Notice>
            ) : (
                <form
                    onSubmit={run(async () => {
                        signIn(
                            (
                                await accountApi(token).updateEmail(
                                    email,
                                    password
                                )
                            ).token
                        );
                        setPassword("");
                        return "Email updated.";
                    })}
                    className="flex flex-col gap-4"
                >
                    <Field
                        label="New email"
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
                    {done && <Notice tone="success">{done}</Notice>}
                    <Button type="submit" busy={busy} className="self-start">
                        Change email
                    </Button>
                </form>
            )}
        </Section>
    );
}

function Danger({ token, guest }: { token: string; guest: boolean }) {
    const { signOut } = useSession();
    const navigate = useNavigate();
    const [confirm, setConfirm] = useState("");
    const { busy, error, run } = useAction();
    return (
        <Section
            title="Delete everything"
            description={
                guest
                    ? "Removes your upload now instead of waiting."
                    : "Removes your account and every uploaded file. This can’t be undone."
            }
        >
            <form
                onSubmit={run(async () => {
                    await accountApi(token).deleteEverything();
                    signOut();
                    navigate({ to: "/" });
                })}
                className="flex flex-col gap-4"
            >
                <Field
                    label='Type "delete" to confirm'
                    autoComplete="off"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                />
                {error && <Notice>{error}</Notice>}
                <Button
                    type="submit"
                    variant="danger"
                    busy={busy}
                    disabled={confirm.trim().toLowerCase() !== "delete"}
                    className="self-start"
                >
                    Delete {guest ? "my data" : "my account"}
                </Button>
            </form>
        </Section>
    );
}

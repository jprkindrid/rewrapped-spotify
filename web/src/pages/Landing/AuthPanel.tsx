import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Mail } from "lucide-react";
import { Button, Card, Field, Notice } from "@/components/ui";
import * as authApi from "@/api/auth";
import { useSession } from "@/state/session";
import { type Panel } from "./shared";

/* ----------------------------------------------------------- auth panel -- */

export function AuthPanel({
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

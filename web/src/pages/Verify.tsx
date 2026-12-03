import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { CircleCheck, CircleX } from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { buttonClass } from "@/components/buttonClass";
import { Card, Spinner } from "@/components/ui";
import { authApi } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Emailed links open /auth/verify?token=…; this page redeems the token with
 *  a POST. (A plain GET link would be "used up" by email scanners that
 *  prefetch links, which is why the server works this way.) */
export function VerifyPage() {
    const { token } = useSearch({ from: "/auth/verify" });
    const { signIn } = useSession();
    const navigate = useNavigate();
    const [state, setState] = useState<
        | { kind: "working" }
        | { kind: "error"; msg: string }
        | { kind: "claimed" }
    >(
        token
            ? { kind: "working" }
            : { kind: "error", msg: "This link is missing its token." }
    );
    // StrictMode runs effects twice in dev; a token is single-use, so guard.
    const started = useRef(false);

    useEffect(() => {
        if (!token || started.current) return;
        started.current = true;
        authApi
            .verify(token)
            .then((res) => {
                signIn(res.token);
                if (res.purpose === "reset")
                    navigate({
                        to: "/account",
                        hash: "password",
                        replace: true,
                    });
                else if (res.purpose === "claim") setState({ kind: "claimed" });
                else navigate({ to: "/you", replace: true });
            })
            .catch((e: Error) => setState({ kind: "error", msg: e.message }));
    }, [token, signIn, navigate]);

    return (
        <div className="min-h-dvh">
            <SiteHeader />
            <main className="mx-auto grid max-w-md grid-cols-1 place-items-center px-4 pt-16">
                <Card className="w-full p-8 text-center">
                    {state.kind === "working" && (
                        <Spinner label="Checking your link…" />
                    )}
                    {state.kind === "claimed" && (
                        <>
                            <CircleCheck
                                className="text-accent-ink mx-auto size-10"
                                aria-hidden
                            />
                            <h1 className="mt-4 text-xl font-semibold">
                                Your data is saved
                            </h1>
                            <p className="text-ink-2 mt-2 text-sm">
                                Your guest session is now an account. Sign in
                                later with an emailed link, or set a password.
                            </p>
                            <div className="mt-6 flex flex-wrap justify-center gap-2">
                                <Link
                                    to="/you"
                                    className={buttonClass("primary")}
                                >
                                    Open your stats
                                </Link>
                                <Link
                                    to="/account"
                                    hash="password"
                                    className={buttonClass("secondary")}
                                >
                                    Set a password
                                </Link>
                            </div>
                        </>
                    )}
                    {state.kind === "error" && (
                        <>
                            <CircleX
                                className="text-danger mx-auto size-10"
                                aria-hidden
                            />
                            <h1 className="mt-4 text-xl font-semibold">
                                That link didn’t work
                            </h1>
                            <p className="text-ink-2 mt-2 text-sm">
                                {state.msg}
                            </p>
                            <Link
                                to="/"
                                className={buttonClass("secondary") + " mt-6"}
                            >
                                Back to sign in
                            </Link>
                        </>
                    )}
                </Card>
            </main>
        </div>
    );
}

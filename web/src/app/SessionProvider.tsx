import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import * as authApi from "@/api/auth";
import { ApiError, type Caller } from "@/api/request";
import {
    DEMO_FLAG,
    SessionContext,
    TOKEN_KEY,
    decodeClaims,
    readStoredSession,
    type Session,
} from "@/state/session";

const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;

export function SessionProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [session, setSession] = useState<Session>(readStoredSession);

    const value = useMemo(() => {
        const signIn = (token: string) => {
            const claims = decodeClaims(token);
            if (!claims) return;
            localStorage.setItem(TOKEN_KEY, token);
            sessionStorage.removeItem(DEMO_FLAG);
            // A different identity must never see the previous one's cache.
            if (
                session.status !== "user" ||
                session.claims.sub !== claims.sub
            ) {
                queryClient.clear();
            }
            setSession({ status: "user", token, claims });
        };
        const startDemo = () => {
            localStorage.removeItem(TOKEN_KEY);
            sessionStorage.setItem(DEMO_FLAG, "1");
            queryClient.clear();
            setSession({ status: "demo" });
        };
        const signOut = () => {
            localStorage.removeItem(TOKEN_KEY);
            sessionStorage.removeItem(DEMO_FLAG);
            queryClient.clear();
            setSession({ status: "signed-out" });
        };
        const caller: Caller | null =
            session.status === "user"
                ? { kind: "user", token: session.token }
                : session.status === "demo"
                  ? { kind: "demo" }
                  : null;
        return { session, caller, signIn, startDemo, signOut };
    }, [session, queryClient]);

    // Any 401 from a data query means the session is gone (expired, signed
    // out elsewhere, account deleted): drop it rather than keep failing.
    const { signOut, signIn } = value;
    useEffect(() => {
        return queryClient.getQueryCache().subscribe((event) => {
            if (
                event.type === "updated" &&
                event.action.type === "error" &&
                event.action.error instanceof ApiError &&
                event.action.error.status === 401
            ) {
                signOut();
            }
        });
    }, [queryClient, signOut]);

    // Keep active accounts signed in: swap a day-old token for a fresh one.
    // Guest tokens already last as long as guest data, and reset sessions
    // are deliberately short, so neither is refreshed.
    const token = session.status === "user" ? session.token : null;
    const claims = session.status === "user" ? session.claims : null;
    useEffect(() => {
        if (!token || !claims || claims.guest || claims.pwreset) return;
        if (Date.now() - claims.iat * 1000 < REFRESH_AFTER_MS) return;
        authApi
            .refresh(token)
            .then((r) => signIn(r.token))
            .catch(() => {});
    }, [token, claims, signIn]);

    return <SessionContext value={value}>{children}</SessionContext>;
}

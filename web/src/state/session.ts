import { createContext, useContext } from "react";

import type { Caller } from "@/api/request";
import type { SessionClaims } from "@/api/types";

export type Session =
    | { status: "signed-out" }
    | { status: "user"; token: string; claims: SessionClaims }
    | { status: "demo" };

export interface SessionContextValue {
    session: Session;
    /** null when signed out. */
    caller: Caller | null;
    signIn: (token: string) => void;
    startDemo: () => void;
    signOut: () => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
    const ctx = useContext(SessionContext);
    if (!ctx)
        throw new Error("useSession must be used inside <SessionProvider>");
    return ctx;
}

/** For pages that only render with a caller (the router guards them). */
export function useCaller(): Caller {
    const { caller } = useSession();
    if (!caller) throw new Error("useCaller used while signed out");
    return caller;
}

export const TOKEN_KEY = "rw-token";
export const DEMO_FLAG = "rw-demo";

/** A JWT is three base64url parts; the middle one is the JSON payload. The
 *  signature can only be checked by the server, so this is display-only. */
export function decodeClaims(token: string): SessionClaims | null {
    try {
        const part = token.split(".")[1];
        const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
        const json = new TextDecoder().decode(
            Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
        );
        const claims = JSON.parse(json) as SessionClaims;
        return claims.exp * 1000 > Date.now() ? claims : null;
    } catch {
        return null;
    }
}

export function readStoredSession(): Session {
    const token = localStorage.getItem(TOKEN_KEY);
    const claims = token ? decodeClaims(token) : null;
    if (token && claims) return { status: "user", token, claims };
    if (token) localStorage.removeItem(TOKEN_KEY);
    if (sessionStorage.getItem(DEMO_FLAG)) return { status: "demo" };
    return { status: "signed-out" };
}

/** Shared by the router's guards, which run outside React. */
export function isSignedIn(): boolean {
    return readStoredSession().status !== "signed-out";
}

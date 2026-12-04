/* The one place that talks HTTP. Each endpoint module (auth, account, data,
   upload) builds on request() and imports as a namespace, e.g.
   `import * as authApi from "@/api/auth"`. */

export const API_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(
    /\/$/,
    ""
);
export const DEMO_KEY: string = import.meta.env.VITE_DEMO_KEY ?? "";

/** Every non-2xx response becomes one of these, carrying the server's
 *  `{"error": "..."}` message (see utils.RespondWithError in Go). */
export class ApiError extends Error {
    readonly status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

export const UNREACHABLE = "Couldn't reach the server. Is it running?";

/** Who we're asking as. Demo mode hits /api/demo/* with the demo key
 *  instead of a session token. */
export type Caller = { kind: "user"; token: string } | { kind: "demo" };

/** Shorthand for calls made with an account or guest token. */
export const asUser = (token: string): Caller => ({ kind: "user", token });

type Query = Record<string, string | number | undefined>;

export async function request<T>(
    method: string,
    path: string,
    opts: { caller?: Caller; query?: Query; body?: unknown } = {}
): Promise<T> {
    const { caller, query, body } = opts;

    let url = API_URL + path;
    if (caller?.kind === "demo") url = url.replace("/api/", "/api/demo/");

    if (query) {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(query)) {
            if (v !== undefined && v !== "") qs.set(k, String(v));
        }
        if (qs.size) url += "?" + qs.toString();
    }

    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (caller?.kind === "user")
        headers.Authorization = `Bearer ${caller.token}`;
    if (caller?.kind === "demo") headers["X-Demo-Key"] = DEMO_KEY;

    let res: Response;
    try {
        res = await fetch(url, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, UNREACHABLE);
    }

    const text = await res.text();
    const data = text ? safeJson(text) : null;

    if (!res.ok) {
        const msg =
            (data && typeof data === "object" && "error" in data
                ? String(data.error)
                : null) ?? `Request failed (${res.status})`;
        throw new ApiError(res.status, msg);
    }
    return data as T;
}

export function safeJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

import { useState, type FormEvent } from "react";

/** Runs an async action for a form, tracking busy/error/success. */
export function useAction() {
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

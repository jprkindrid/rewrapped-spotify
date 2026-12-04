import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import * as accountApi from "@/api/account";
import { useSession } from "@/state/session";
import type { SessionClaims } from "@/api/types";
import { Section } from "./Section";
import { useAction } from "./shared";

export function Password({
    token,
    claims,
}: {
    token: string;
    claims: SessionClaims;
}) {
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
                        (await accountApi.updatePassword(token, current, next))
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

import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import * as accountApi from "@/api/account";
import { useSession } from "@/state/session";
import { Section } from "./Section";
import { useAction } from "./shared";

export function Email({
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
                                await accountApi.updateEmail(
                                    token,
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

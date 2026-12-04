import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Notice } from "@/components/ui";
import * as accountApi from "@/api/account";
import * as authApi from "@/api/auth";
import { useSession } from "@/state/session";
import { Section } from "./Section";
import { useAction } from "./shared";

export function ClaimGuest({ token }: { token: string }) {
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
                    const res = await accountApi.claim(
                        token,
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

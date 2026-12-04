import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import * as accountApi from "@/api/account";
import { useSession } from "@/state/session";
import { Section } from "./Section";
import { useAction } from "./shared";

export function DisplayName({
    token,
    current,
}: {
    token: string;
    current: string;
}) {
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
                        (await accountApi.updateDisplayName(token, name)).token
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

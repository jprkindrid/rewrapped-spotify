import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button, Field, Notice } from "@/components/ui";
import * as accountApi from "@/api/account";
import { useSession } from "@/state/session";
import { Section } from "./Section";
import { useAction } from "./shared";

export function Danger({ token, guest }: { token: string; guest: boolean }) {
    const { signOut } = useSession();
    const navigate = useNavigate();
    const [confirm, setConfirm] = useState("");
    const { busy, error, run } = useAction();
    return (
        <Section
            title="Delete everything"
            description={
                guest
                    ? "Removes your upload now instead of waiting."
                    : "Removes your account and every uploaded file. This can’t be undone."
            }
        >
            <form
                onSubmit={run(async () => {
                    await accountApi.deleteEverything(token);
                    signOut();
                    navigate({ to: "/" });
                })}
                className="flex flex-col gap-4"
            >
                <Field
                    label='Type "delete" to confirm'
                    autoComplete="off"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                />
                {error && <Notice>{error}</Notice>}
                <Button
                    type="submit"
                    variant="danger"
                    busy={busy}
                    disabled={confirm.trim().toLowerCase() !== "delete"}
                    className="self-start"
                >
                    Delete {guest ? "my data" : "my account"}
                </Button>
            </form>
        </Section>
    );
}

import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/app/SiteHeader";
import { Notice } from "@/components/ui";
import { fmtDay } from "@/lib/format";
import { useSession } from "@/state/session";
import { ClaimGuest } from "./ClaimGuest";
import { Danger } from "./Danger";
import { DisplayName } from "./DisplayName";
import { Email } from "./Email";
import { Password } from "./Password";

export function AccountPage() {
    const { session } = useSession();

    // Jump to #password when arriving from a reset link.
    useEffect(() => {
        if (location.hash)
            document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }, []);

    if (session.status !== "user") return null;
    const { token, claims } = session;

    return (
        <div className="min-h-dvh pb-24">
            <SiteHeader />
            <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
                <Link
                    to="/you"
                    className="text-ink-3 hover:text-ink inline-flex items-center gap-1 text-sm"
                >
                    <ArrowLeft className="size-4" aria-hidden /> Back to your
                    stats
                </Link>
                <h1 className="display mt-4 text-5xl">
                    {claims.guest ? "Keep your data" : "Account"}
                </h1>
                <p className="text-ink-2 mt-2">
                    {claims.guest
                        ? `You're a guest. Your upload is deleted after ${fmtDay(new Date(claims.exp * 1000))} unless you save it.`
                        : `Signed in as ${claims.display_name ?? "you"}.`}
                </p>

                <div className="mt-8 flex flex-col gap-4">
                    {claims.guest ? (
                        <ClaimGuest token={token} />
                    ) : (
                        <>
                            {claims.pwreset && (
                                <Notice tone="info">
                                    You opened a password reset link. Choose a
                                    new password below within 15 minutes.
                                </Notice>
                            )}
                            <DisplayName
                                token={token}
                                current={claims.display_name ?? ""}
                            />
                            <Password token={token} claims={claims} />
                            <Email
                                token={token}
                                hasPassword={!!claims.has_password}
                            />
                        </>
                    )}
                    <Danger token={token} guest={!!claims.guest} />
                </div>
            </main>
        </div>
    );
}

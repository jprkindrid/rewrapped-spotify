import { type ReactNode } from "react";
import { Card } from "@/components/ui";

export function Section({
    id,
    title,
    description,
    children,
}: {
    id?: string;
    title: string;
    description?: ReactNode;
    children: ReactNode;
}) {
    return (
        <Card>
            <div
                id={id}
                className="grid scroll-mt-24 grid-cols-1 gap-6 md:grid-cols-[14rem_minmax(0,1fr)]"
            >
                <div>
                    <h2 className="font-semibold tracking-tight">{title}</h2>
                    {description && (
                        <p className="text-ink-3 mt-1 text-sm">{description}</p>
                    )}
                </div>
                <div className="flex max-w-md flex-col gap-4">{children}</div>
            </div>
        </Card>
    );
}

import { useId, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { cx } from "@/lib/cx";
import { useIsPhone } from "@/lib/useMediaQuery";

export interface Details {
    title: string;
    subtitle?: string;
    kind: "artist" | "track";
    image?: string;
    href?: string;
    stats: { label: string; value: ReactNode }[];
}

/** A list row that, on phones, opens a small sheet with everything the row
 *  had to truncate or hide. On wider screens it's a plain row.
 *  Children must not contain links or buttons: on phones they sit inside one. */
export function DetailRow({
    className,
    details,
    children,
}: {
    className?: string;
    details: Details;
    children: ReactNode;
}) {
    const phone = useIsPhone();
    const id = useId();

    if (!phone) return <li className={className}>{children}</li>;
    return (
        <li>
            <button
                type="button"
                popoverTarget={id}
                aria-haspopup="dialog"
                aria-label={`Details for ${details.title}`}
                className={cx(
                    "active:bg-raised w-full text-left transition-colors",
                    className
                )}
            >
                {children}
            </button>
            <DetailPopover id={id} {...details} />
        </li>
    );
}

function DetailPopover({
    id,
    title,
    subtitle,
    kind,
    image,
    href,
    stats,
}: Details & { id: string }) {
    return (
        // popover="auto": the browser shows it in the top layer, and closes it
        // on Esc or a tap outside. The utility classes undo the default
        // centered box and pin it to the bottom of the screen like a sheet.
        <div
            id={id}
            popover="auto"
            role="dialog"
            aria-label={title}
            className={cx(
                "bg-surface text-ink ring-line inset-x-3 top-auto bottom-3 m-0 max-h-[85dvh] w-auto overflow-y-auto rounded-2xl p-4 shadow-2xl ring-1",
                "backdrop:bg-black/50",
                // Slide up on open; transition-discrete lets `display` animate.
                "translate-y-4 opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-200 open:translate-y-0 open:opacity-100 starting:open:translate-y-4 starting:open:opacity-0"
            )}
        >
            <div className="flex items-start gap-3">
                <Artwork src={image} kind={kind} className="size-16" />
                <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{title}</p>
                    {subtitle && (
                        <p className="text-ink-2 text-sm break-words">
                            {subtitle}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    popoverTarget={id}
                    popoverTargetAction="hide"
                    aria-label="Close"
                    className="text-ink-3 hover:bg-raised hover:text-ink -m-1 grid size-8 shrink-0 place-items-center rounded-md"
                >
                    <X className="size-4" aria-hidden />
                </button>
            </div>
            <dl className="divide-line mt-4 divide-y text-sm">
                {stats.map((s) => (
                    <div
                        key={s.label}
                        className="flex justify-between gap-4 py-2"
                    >
                        <dt className="text-ink-3">{s.label}</dt>
                        <dd className="tnum text-right font-semibold">
                            {s.value}
                        </dd>
                    </div>
                ))}
            </dl>
            {href && (
                <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-raised hover:text-accent-ink mt-3 flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold"
                >
                    Open in Spotify
                    <ExternalLink className="size-4" aria-hidden />
                </a>
            )}
        </div>
    );
}

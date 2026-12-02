import { useId, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { cx } from "@/lib/cx";

export interface Details {
    title: string;
    subtitle?: string;
    kind: "artist" | "track";
    image?: string;
    href?: string;
    stats: { label: string; value: ReactNode }[];
}

/** A list row that opens a popover with everything the row truncates or
 *  leaves out, so rows stay short. Phones get a bottom sheet, wider screens
 *  a centered card. Children must not contain links or buttons: they sit
 *  inside one. */
export function DetailRow({
    className,
    details,
    children,
}: {
    className?: string;
    details: Details;
    children: ReactNode;
}) {
    const id = useId();

    return (
        <li>
            <button
                type="button"
                popoverTarget={id}
                aria-haspopup="dialog"
                aria-label={`Details for ${details.title}`}
                className={cx(
                    // Raised is darker than the card in light mode and
                    // lighter in dark mode, so hover reads as a highlight in
                    // both; pressing goes one step further.
                    "hover:bg-raised active:bg-line w-full cursor-pointer text-left transition-colors",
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
        // on Esc or a click outside. On phones the utility classes undo the
        // default centered box and pin it to the bottom like a sheet; from
        // `sm` up, inset-0 + m-auto + h-fit put it back in the middle.
        <div
            id={id}
            popover="auto"
            role="dialog"
            aria-label={title}
            className={cx(
                "bg-surface text-ink ring-line inset-x-3 top-auto bottom-3 m-0 max-h-[85dvh] w-auto overflow-y-auto rounded-2xl p-4 shadow-2xl ring-1",
                "sm:inset-0 sm:m-auto sm:h-fit sm:w-full sm:max-w-sm sm:p-5",
                // The backdrop is its own layer: fade it with the card, or the
                // page snaps dark on open and back on close.
                "backdrop:bg-black/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-200 open:backdrop:bg-black/50 starting:open:backdrop:bg-black/0",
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

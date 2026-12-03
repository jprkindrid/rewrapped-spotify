import { useId, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { FocusLink } from "@/components/FocusLink";
import {
    rowButtonClass,
    sheetActionClass,
    sheetClass,
} from "@/components/sheetStyles";
import { cx } from "@/lib/cx";

export interface Details {
    title: string;
    subtitle?: string;
    kind: "artist" | "track";
    image?: string;
    href?: string;
    stats: { label: string; value: ReactNode }[];
    /** Extra action under the stats, e.g. a link elsewhere in the app.
     *  Style it with `sheetActionClass` to match "Open in Spotify". */
    action?: ReactNode;
    /** Adds "View full insights" as the last action, to the focus page for
     *  this artist (or track, with `track`). The popover is for reading at
     *  a glance; this is the way on to everything else. */
    insights?: { artist?: string; track?: string };
}

/** A list row that opens a popover with everything the row truncates or
 *  leaves out, so rows stay short. Children must not contain links or
 *  buttons: they sit inside one. */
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
                className={cx(rowButtonClass, className)}
            >
                {children}
            </button>
            <DetailPopover id={id} {...details} />
        </li>
    );
}

/** A list row that runs `onSelect` when clicked, for rows that open
 *  something bigger than a popover. `selected` keeps it highlighted. */
export function SelectRow({
    className,
    label,
    selected,
    onSelect,
    children,
}: {
    className?: string;
    label: string;
    selected?: boolean;
    onSelect: () => void;
    children: ReactNode;
}) {
    return (
        <li>
            <button
                type="button"
                aria-label={label}
                aria-current={selected || undefined}
                onClick={onSelect}
                className={cx(
                    rowButtonClass,
                    selected && "bg-raised",
                    className
                )}
            >
                {children}
            </button>
        </li>
    );
}

/** The X in a sheet's corner. */
export function CloseButton(props: {
    popoverTarget?: string;
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            popoverTarget={props.popoverTarget}
            popoverTargetAction={props.popoverTarget ? "hide" : undefined}
            onClick={props.onClick}
            aria-label="Close"
            className="text-ink-3 hover:bg-raised hover:text-ink -m-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md"
        >
            <X className="size-4" aria-hidden />
        </button>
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
    action,
    insights,
}: Details & { id: string }) {
    return (
        <div
            id={id}
            popover="auto"
            role="dialog"
            aria-label={title}
            className={cx(sheetClass, "p-4 sm:max-w-sm sm:p-5")}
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
                <CloseButton popoverTarget={id} />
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
            {action}
            {href && (
                <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className={sheetActionClass}
                >
                    Open in Spotify
                    <ExternalLink className="size-4" aria-hidden />
                </a>
            )}
            {insights && (
                <FocusLink artist={insights.artist} track={insights.track} />
            )}
        </div>
    );
}

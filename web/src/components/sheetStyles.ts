// Class lists shared by DetailRow and the Discovery artist panel. They live
// here, not in DetailRow.tsx, because Fast Refresh wants component files to
// export only components.
import { cx } from "@/lib/cx";

/** A clickable list row. Raised is darker than the card in light mode and
 *  lighter in dark mode, so hover reads as a highlight in both; pressing
 *  goes one step further. */
export const rowButtonClass =
    "hover:bg-raised active:bg-line w-full cursor-pointer text-left transition-colors";

/** A popover laid out as a bottom sheet on phones and a centered card from
 *  `sm` up. Add padding and a `sm:max-w-*` for the card's width; padding is
 *  left out so content with a sticky header can run edge to edge.
 *
 *  popover="auto" puts it in the top layer and closes it on Esc or a click
 *  outside. On phones the utility classes undo the default centered box and
 *  pin it to the bottom; from `sm` up, inset-0 + m-auto + h-fit put it back
 *  in the middle. */
export const sheetClass = cx(
    "bg-surface text-ink ring-line inset-x-3 top-auto bottom-3 m-0 max-h-[85dvh] w-auto overflow-y-auto overscroll-contain rounded-2xl shadow-2xl ring-1",
    "sm:inset-0 sm:m-auto sm:h-fit sm:w-full",
    // The backdrop is its own layer: fade it with the card, or the page
    // snaps dark on open and back on close.
    "backdrop:bg-black/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-200 open:backdrop:bg-black/50 starting:open:backdrop:bg-black/0",
    // Slide up on open; transition-discrete lets `display` animate.
    "translate-y-4 opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-200 open:translate-y-0 open:opacity-100 starting:open:translate-y-4 starting:open:opacity-0"
);

/** A full-width button or link at the bottom of a sheet. */
export const sheetActionClass =
    "bg-raised hover:text-accent-ink mt-3 flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";

import { cx } from "@/lib/cx";

const navButton =
    "grid size-8 place-items-center rounded-md text-ink-2 transition-colors hover:bg-raised hover:text-ink aria-disabled:pointer-events-none aria-disabled:opacity-30";

/** Every class is set here (no library stylesheet), so the calendars follow
 *  light/dark mode like everything else. */
const baseClassNames = {
    root: "w-fit",
    months: "relative flex flex-col gap-8 sm:flex-row",
    month: "flex flex-col gap-4",
    nav: "absolute inset-x-0 top-0 flex h-8 items-center justify-between",
    button_previous: navButton,
    button_next: navButton,
    month_caption: "flex h-8 items-center justify-center px-10",
    caption_label:
        "flex h-8 items-center gap-1 rounded-md pr-1 pl-2 text-sm font-semibold",
    dropdowns: "flex items-center gap-1",
    dropdown_root:
        "relative rounded-md transition-colors hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-accent",
    // The real <select> sits invisibly on top of its label.
    dropdown:
        "absolute inset-0 cursor-pointer text-base opacity-0 [&>option]:bg-surface [&>option]:text-ink",
    month_grid: "border-collapse",
    weekdays: "flex",
    weekday: "w-9 text-center text-xs font-medium text-ink-3",
    week: "mt-1 flex",
    day: "group/day relative size-9 p-0 text-center text-sm",
    day_button: cx(
        "size-9 rounded-md transition-colors tnum",
        "hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent"
    ),
    today: "font-semibold text-accent-ink",
    outside: "text-ink-3 opacity-60",
    disabled: "pointer-events-none text-ink-3 opacity-30",
    // Range shading: a continuous band, with solid ends.
    range_middle:
        "bg-accent/15 [&>button]:rounded-none [&>button]:text-ink [&>button]:hover:bg-accent/25",
    range_start:
        "rounded-l-md bg-accent/15 [&>button]:bg-accent [&>button]:text-on-accent [&>button]:hover:bg-accent",
    range_end:
        "rounded-r-md bg-accent/15 [&>button]:bg-accent [&>button]:text-on-accent [&>button]:hover:bg-accent",
    selected: "font-semibold",
    hidden: "invisible",
};

const components = {
    Chevron: ({
        orientation,
        className,
    }: {
        orientation?: "up" | "down" | "left" | "right";
        className?: string;
    }) => {
        const Icon =
            orientation === "left"
                ? ChevronLeft
                : orientation === "right"
                  ? ChevronRight
                  : ChevronDown;
        return <Icon className={cx("size-4", className)} aria-hidden />;
    },
};

/** react-day-picker in range mode, styled with this app's tokens. Every
 *  class is set here (no library stylesheet), so it follows light/dark mode
 *  like everything else. Days between the two picks get a soft wash; the
 *  picked days themselves are solid accent. */
export function RangeCalendar({
    selected,
    onSelect,
    months,
    defaultMonth,
    startMonth,
    endMonth,
}: {
    selected: DateRange | undefined;
    onSelect: (range: DateRange | undefined) => void;
    /** 1 on narrow screens, 2 side by side on wide ones. */
    months: number;
    defaultMonth?: Date;
    /** Limits the month/year dropdowns to the years you have data for. */
    startMonth?: Date;
    endMonth?: Date;
}) {
    return (
        <DayPicker
            mode="range"
            selected={selected}
            onSelect={onSelect}
            numberOfMonths={months}
            defaultMonth={defaultMonth}
            startMonth={startMonth}
            endMonth={endMonth}
            captionLayout="dropdown"
            showOutsideDays
            disabled={{ after: new Date() }}
            formatters={{
                formatMonthDropdown: (d) =>
                    d.toLocaleString(undefined, { month: "short" }),
            }}
            classNames={baseClassNames}
            components={components}
        />
    );
}

/** The calendar runs in 2000, a leap year, so Feb 29 is always there. */
const ANY_YEAR = 2000;

/** A month-and-day picker for when the year doesn't matter (On this day).
 *  Dates in and out are in the year 2000; read only month and day. The
 *  caption shows just the month, and the weekday header is hidden because
 *  2000's weekdays don't match any year you'd be thinking of. `marked` days
 *  get a small accent dot under the number. */
export function DayCalendar({
    selected,
    onSelect,
    marked,
}: {
    selected: Date;
    onSelect: (day: Date) => void;
    marked?: (day: Date) => boolean;
}) {
    const now = new Date();
    return (
        <DayPicker
            mode="single"
            required
            selected={selected}
            onSelect={onSelect}
            defaultMonth={selected}
            startMonth={new Date(ANY_YEAR, 0, 1)}
            endMonth={new Date(ANY_YEAR, 11, 1)}
            // Today's month and day, so it still gets the "today" style.
            today={new Date(ANY_YEAR, now.getMonth(), now.getDate())}
            hideWeekdays
            formatters={{
                formatCaption: (d) =>
                    d.toLocaleString(undefined, { month: "long" }),
            }}
            modifiers={marked ? { marked } : undefined}
            modifiersClassNames={{
                marked: "after:bg-accent after:pointer-events-none after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full",
            }}
            classNames={{
                ...baseClassNames,
                selected:
                    "font-semibold [&>button]:bg-accent [&>button]:text-on-accent [&>button]:hover:bg-accent after:hidden",
            }}
            components={components}
        />
    );
}

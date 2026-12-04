import { useId, useRef } from "react";
import { ChevronDown, X } from "lucide-react";
import { DayCalendar } from "@/components/RangeCalendar";
import { sheetClass } from "@/components/sheetStyles";
import { cx } from "@/lib/cx";
import { useListenedDays } from "@/api/queries";
import { keyOf, dateOf } from "./shared";

/** The big date heading, as a button that opens a calendar. The sheet sits
 *  next to the <h1>, not in it: a heading may only hold inline content. */
export function DayHeading({
    day,
    label,
    onPick,
}: {
    day: string;
    label: string;
    onPick: (day: string) => void;
}) {
    const id = useId();
    const sheet = useRef<HTMLDivElement>(null);
    const listened = useListenedDays();

    return (
        <>
            <h1 className="display mt-2 text-4xl sm:text-6xl lg:text-7xl">
                <button
                    type="button"
                    popoverTarget={id}
                    aria-label={`${label}. Choose a day`}
                    className="hover:text-accent-ink focus-visible:outline-accent inline-flex cursor-pointer items-center gap-3 rounded-lg text-left transition-colors focus-visible:outline-2"
                >
                    {label}
                    <ChevronDown
                        className="text-ink-3 size-8 shrink-0 sm:size-10"
                        aria-hidden
                    />
                </button>
            </h1>
            <div
                ref={sheet}
                id={id}
                popover="auto"
                role="dialog"
                aria-label="Choose a day"
                className={cx(sheetClass, "p-4 sm:max-w-fit sm:p-5")}
            >
                <div className="mb-3 flex items-center justify-between gap-6">
                    <h2 className="font-semibold">Choose a day</h2>
                    <button
                        type="button"
                        popoverTarget={id}
                        popoverTargetAction="hide"
                        aria-label="Close"
                        className="text-ink-3 hover:bg-raised hover:text-ink -m-2 grid size-10 cursor-pointer place-items-center rounded-md sm:-m-1 sm:size-8"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>
                <div className="flex justify-center">
                    <DayCalendar
                        // Remount on change so the calendar opens on the
                        // picked day's month.
                        key={day}
                        selected={dateOf(day)}
                        onSelect={(d) => {
                            onPick(keyOf(d));
                            sheet.current?.hidePopover();
                        }}
                        marked={
                            listened.data
                                ? (d) => listened.data.has(keyOf(d))
                                : undefined
                        }
                    />
                </div>
                <p className="text-ink-3 mt-3 flex items-center gap-2 text-xs">
                    <span className="bg-accent size-1.5 rounded-full" />
                    You listened on this day in at least one year
                </p>
            </div>
        </>
    );
}

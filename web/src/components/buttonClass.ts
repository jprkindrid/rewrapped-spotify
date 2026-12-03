import { cx } from "@/lib/cx";

export type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
    primary:
        "bg-accent text-on-accent hover:brightness-110 active:brightness-95",
    secondary:
        "bg-surface text-ink ring-1 ring-line hover:ring-axis hover:bg-raised",
    ghost: "text-ink-2 hover:text-ink hover:bg-raised",
    danger: "bg-danger text-white hover:brightness-110",
};

export type Size = "sm" | "md" | "lg";

/** Height and padding for the usual icon-beside-label layout. */
const boxes: Record<Size, string> = {
    sm: "min-h-8 px-3 py-1",
    md: "min-h-10 px-4 py-2",
    lg: "min-h-12 px-6 py-2.5",
};
const text: Record<Size, string> = {
    sm: "text-sm",
    md: "text-sm",
    lg: "text-base",
};

/** `stacked` puts the icon above the label and lets the height follow the
 *  content, for narrow buttons sharing a row (e.g. a sheet's actions). */
export function buttonClass(
    variant: Variant = "secondary",
    size: Size = "md",
    stacked = false
) {
    return cx(
        "inline-flex items-center justify-center rounded-lg text-center font-semibold transition active:scale-[0.97]",
        "disabled:pointer-events-none disabled:opacity-50",
        stacked ? "flex-col gap-1 px-2 py-2.5" : cx("gap-2", boxes[size]),
        text[size],
        variants[variant]
    );
}

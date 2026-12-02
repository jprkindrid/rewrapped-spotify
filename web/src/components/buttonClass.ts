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

export function buttonClass(
    variant: Variant = "secondary",
    size: "sm" | "md" | "lg" = "md"
) {
    return cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition",
        "disabled:pointer-events-none disabled:opacity-50",
        size === "sm" && "h-8 px-3 text-sm",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-base",
        variants[variant]
    );
}

import type {
    ButtonHTMLAttributes,
    InputHTMLAttributes,
    ReactNode,
    Ref,
} from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";

import { buttonClass, type Size, type Variant } from "@/components/buttonClass";
import { cx } from "@/lib/cx";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
    /** Icon above the label; see buttonClass. */
    stacked?: boolean;
    busy?: boolean;
}

export function Button({
    variant,
    size,
    stacked,
    busy,
    className,
    children,
    disabled,
    ...rest
}: ButtonProps) {
    return (
        <button
            type="button"
            className={cx(buttonClass(variant, size, stacked), className)}
            disabled={disabled || busy}
            aria-busy={busy || undefined}
            {...rest}
        >
            {busy && (
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
            )}
            {children}
        </button>
    );
}

/** A row of mutually exclusive options (radio-group semantics). */
export function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
    size = "md",
    className,
}: {
    value: T;
    options: { value: T; label: ReactNode }[];
    onChange: (v: T) => void;
    label: string;
    size?: "sm" | "md";
    className?: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            // w-fit: as a grid or block child it would otherwise stretch to the
            // full width with its options bunched on the left.
            className={cx(
                "bg-raised inline-flex w-fit rounded-lg p-0.5",
                className
            )}
        >
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(o.value)}
                        className={cx(
                            "rounded-md font-medium whitespace-nowrap transition active:scale-[0.97]",
                            size === "sm"
                                ? "px-3 py-1.5 text-xs sm:py-1"
                                : "px-4 py-2 text-sm",
                            active
                                ? "bg-surface text-ink ring-line shadow-sm ring-1"
                                : "text-ink-2 hover:text-ink"
                        )}
                    >
                        {o.label}
                    </button>
                );
            })}
        </div>
    );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    hint?: ReactNode;
}

export function Field({ label, hint, id, className, ...rest }: FieldProps) {
    const inputId = id ?? `f-${label.replace(/\W+/g, "-").toLowerCase()}`;
    return (
        <div className={cx("flex flex-col gap-2", className)}>
            <label htmlFor={inputId} className="text-ink-2 text-sm font-medium">
                {label}
            </label>
            <input
                id={inputId}
                className="bg-page text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-11 rounded-lg px-4 ring-1 transition outline-none focus:ring-2"
                {...rest}
            />
            {hint && <p className="text-ink-3 text-xs">{hint}</p>}
        </div>
    );
}

export function Card({
    className,
    children,
    ref,
}: {
    className?: string;
    children: ReactNode;
    ref?: Ref<HTMLElement>;
}) {
    return (
        <section
            ref={ref}
            className={cx(
                "bg-surface ring-line rounded-2xl p-5 ring-1 sm:p-6",
                className
            )}
        >
            {children}
        </section>
    );
}

export function Notice({
    tone = "error",
    children,
}: {
    tone?: "error" | "info" | "success";
    children: ReactNode;
}) {
    return (
        <div
            role={tone === "error" ? "alert" : "status"}
            className={cx(
                "flex items-start gap-2 rounded-xl px-4 py-3 text-sm",
                tone === "error" && "bg-danger/10 text-danger",
                tone === "info" && "bg-raised text-ink-2",
                tone === "success" && "bg-accent/12 text-accent-ink"
            )}
        >
            {tone === "error" && (
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            )}
            <div className="min-w-0 break-words">{children}</div>
        </div>
    );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
    return (
        <span
            role="status"
            className="text-ink-3 inline-flex items-center gap-2 text-sm"
        >
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            {label}
        </span>
    );
}

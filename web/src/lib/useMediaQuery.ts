import { useSyncExternalStore } from "react";

/** True while the CSS media query matches; re-renders when it changes. */
export function useMediaQuery(query: string) {
    return useSyncExternalStore(
        (onChange) => {
            const mql = matchMedia(query);
            mql.addEventListener("change", onChange);
            return () => mql.removeEventListener("change", onChange);
        },
        () => matchMedia(query).matches
    );
}

/** At or above Tailwind's `lg` breakpoint (1024px). */
export const useIsLarge = () => useMediaQuery("(min-width: 1024px)");

/** Below Tailwind's `sm` breakpoint (640px). */
export const useIsPhone = () => useMediaQuery("(max-width: 639.98px)");

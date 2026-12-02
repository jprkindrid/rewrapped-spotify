import { useEffect, useState } from "react";

/** Measures an element's width with ResizeObserver so SVG charts can be
 *  drawn at real pixel sizes (crisp 1px gridlines, readable text) instead
 *  of being scaled by a viewBox. Attach the returned ref callback. */
export function useWidth<T extends HTMLElement>() {
    const [el, setEl] = useState<T | null>(null);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => {
            setWidth(Math.floor(entry.contentRect.width));
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [el]);

    return [setEl, width] as const;
}

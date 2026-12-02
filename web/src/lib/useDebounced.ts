import { useEffect, useState } from "react";

/** The value, but only after it stops changing for `ms`. Keeps search from
 *  firing a request on every keystroke. */
export function useDebounced<T>(value: T, ms = 250): T {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

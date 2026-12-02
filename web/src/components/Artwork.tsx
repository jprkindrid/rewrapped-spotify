import { useState } from "react";
import { Disc3, Mic2 } from "lucide-react";

import { cx } from "@/lib/cx";

/** Album/artist image with a calm placeholder while loading or if missing.
 *  Artists are round, albums square: a visual cue for which list you're in. */
export function Artwork({
    src,
    kind,
    className,
    alt = "",
}: {
    src?: string;
    kind: "artist" | "track";
    className?: string;
    alt?: string;
}) {
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);
    const shape = kind === "artist" ? "rounded-full" : "rounded-lg";
    const Icon = kind === "artist" ? Mic2 : Disc3;
    return (
        <div
            className={cx(
                "bg-raised relative shrink-0 overflow-hidden",
                shape,
                className
            )}
        >
            {(!src || failed || !loaded) && (
                <Icon
                    className="text-ink-3 absolute inset-0 m-auto size-1/3 opacity-60"
                    aria-hidden
                />
            )}
            {src && !failed && (
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    onLoad={() => setLoaded(true)}
                    onError={() => setFailed(true)}
                    className={cx(
                        "size-full object-cover transition-opacity duration-500",
                        loaded ? "opacity-100" : "opacity-0"
                    )}
                />
            )}
        </div>
    );
}

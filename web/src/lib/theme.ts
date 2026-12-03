import { useEffect, useState } from "react";

export type ThemeChoice = "system" | "light" | "dark";
const KEY = "rw-theme";
const media = () => matchMedia("(prefers-color-scheme: dark)");

function apply(choice: ThemeChoice) {
    const dark = choice === "dark" || (choice === "system" && media().matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    // The phone's browser bar takes this color; match --page.
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#0e100e" : "#f6f5f1");
}

export function useTheme() {
    const [choice, setChoice] = useState<ThemeChoice>(
        () => (localStorage.getItem(KEY) as ThemeChoice | null) ?? "system"
    );

    useEffect(() => {
        apply(choice);
        if (choice === "system") localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, choice);
        if (choice !== "system") return;
        // Follow the OS live while on "system".
        const m = media();
        const onChange = () => apply("system");
        m.addEventListener("change", onChange);
        return () => m.removeEventListener("change", onChange);
    }, [choice]);

    return { choice, setChoice };
}

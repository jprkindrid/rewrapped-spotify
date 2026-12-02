import { defineConfig } from "vite";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const isDev = process.env.NODE_ENV === "development";

export default defineConfig({
    plugins: [
        react(),
        // The React Compiler auto-memoizes components; skipped in dev for speed.
        ...(isDev ? [] : [babel({ presets: [reactCompilerPreset()] })]),
        tailwindcss(),
    ],
    resolve: {
        alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    server: {
        host: "127.0.0.1",
        port: 5173,
        proxy: {
            "^/(api|auth)/": {
                target: "http://127.0.0.1:8080",
                changeOrigin: true,
                // /auth/verify is both a page (emailed links open it in the
                // browser) and an API endpoint (the page POSTs to it). Let
                // browser navigations through to the SPA instead of the API.
                bypass(req) {
                    if (req.headers.accept?.includes("text/html")) {
                        return req.url;
                    }
                },
            },
        },
    },
});

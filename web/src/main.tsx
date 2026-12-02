import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";

import "./index.css";
import { SessionProvider } from "@/components/SessionProvider";
import { ApiError } from "@/lib/api";
import { router } from "@/router";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnWindowFocus: false,
            // Don't retry what won't change: auth failures, missing data,
            // bad params. Do retry network blips and 5xx once.
            retry: (count, err) =>
                !(
                    err instanceof ApiError &&
                    err.status >= 400 &&
                    err.status < 500
                ) && count < 1,
        },
    },
});

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <SessionProvider>
                <RouterProvider router={router} />
            </SessionProvider>
        </QueryClientProvider>
    </StrictMode>
);

/* Signing in and out. Use as `import * as authApi from "@/api/auth"`. */
import { asUser, request } from "@/api/request";
import type { MessageResponse, TokenResponse } from "@/api/types";

export function config() {
    return request<{ email_enabled: boolean }>("GET", "/auth/config");
}

export function login(email: string, password: string) {
    return request<TokenResponse>("POST", "/auth/login", {
        body: { email, password },
    });
}

export function register(
    email: string,
    password: string,
    display_name: string
) {
    return request<TokenResponse>("POST", "/auth/register", {
        body: { email, password, display_name },
    });
}

export function guest() {
    return request<TokenResponse>("POST", "/auth/guest");
}

export function emailLink(email: string, purpose: "login" | "reset") {
    return request<MessageResponse>("POST", "/auth/email-link", {
        body: { email, purpose },
    });
}

export function verify(token: string) {
    return request<{ token: string; purpose: "login" | "reset" | "claim" }>(
        "POST",
        "/auth/verify",
        { body: { token } }
    );
}

export function refresh(token: string) {
    return request<TokenResponse>("POST", "/auth/refresh", {
        caller: asUser(token),
    });
}

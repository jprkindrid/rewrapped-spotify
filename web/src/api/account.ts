/* Changing your own account. Every call needs a session token.
   Use as `import * as accountApi from "@/api/account"`. */
import { asUser, request } from "@/api/request";
import type { MessageResponse, TokenResponse } from "@/api/types";

/** Password given → immediate (token back). Empty → emails a link. */
export function claim(
    token: string,
    email: string,
    password: string,
    display_name: string
) {
    return request<Partial<TokenResponse & MessageResponse>>(
        "POST",
        "/api/account/claim",
        { caller: asUser(token), body: { email, password, display_name } }
    );
}

export function updateEmail(
    token: string,
    new_email: string,
    password: string
) {
    return request<TokenResponse>("PUT", "/api/account/email", {
        caller: asUser(token),
        body: { new_email, password },
    });
}

export function updatePassword(
    token: string,
    current_password: string,
    new_password: string
) {
    return request<TokenResponse>("PUT", "/api/account/password", {
        caller: asUser(token),
        body: { current_password, new_password },
    });
}

export function updateDisplayName(token: string, display_name: string) {
    return request<TokenResponse>("PUT", "/api/account/display-name", {
        caller: asUser(token),
        body: { display_name },
    });
}

export function deleteEverything(token: string) {
    return request<MessageResponse>("DELETE", "/api/delete", {
        caller: asUser(token),
    });
}

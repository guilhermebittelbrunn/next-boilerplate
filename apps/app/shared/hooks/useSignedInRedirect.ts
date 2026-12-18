"use client";

import { logout } from "@repo/auth/client";
import useAuth from "@repo/auth/provider";
import { getDictionary } from "@repo/internationalization/client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { configuredApiUrl } from "@/shared/lib/apiUrl";
import { commonHomePath } from "@/shared/lib/localePath";
import { resolveAppPostLoginPath } from "@/shared/lib/postLoginNavigation";
import {
    goToSecondFactor,
    isSecondFactorRequiredCode,
} from "@/shared/lib/secondFactorNavigation";

type SessionWrite =
    | { status: "written"; token: string }
    | { status: "second-factor" }
    | { status: "failed" };

async function refusalCodeOf(response: Response): Promise<unknown> {
    try {
        const body = (await response.json()) as { error?: { code?: unknown } };
        return body.error?.code;
    } catch {
        return null;
    }
}

async function establishSession(user: {
    getIdToken: () => Promise<string>;
}): Promise<SessionWrite> {
    const token = await user.getIdToken().catch(() => null);
    if (!token) {
        return { status: "failed" };
    }
    const response = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
    }).catch(() => null);
    if (response?.ok) {
        return { status: "written", token };
    }
    if (response && isSecondFactorRequiredCode(await refusalCodeOf(response))) {
        return { status: "second-factor" };
    }
    return { status: "failed" };
}

/**
 * Sends a visitor who is already signed in on the client to the panel, but only once the
 * session cookie is written: the proxy bounces any destination that arrives without it
 * back to this screen. Without the cookie the client is signed out so the form shows,
 * unless the sign-in only owes the second factor: then it goes to the challenge, keeping
 * the first factor already given. Without the API URL the panel cannot confirm any session,
 * so the client is signed out right away and the form shows.
 */
export function useSignedInRedirect(): void {
    const { user, loading } = useAuth();
    const { locale } = getDictionary();
    const queryClient = useQueryClient();

    useEffect(() => {
        // A sign-in started on this screen writes the cookie and navigates on its own, or
        // signs the client out when the write fails. Racing it with a second write could
        // sign out a client user it is about to carry into the panel.
        if (loading || !user || queryClient.isMutating() > 0) {
            return;
        }
        let cancelled = false;
        (async () => {
            if (!configuredApiUrl()) {
                await logout().catch(() => null);
                return;
            }
            const session = await establishSession(user);
            if (cancelled) {
                return;
            }
            if (session.status === "second-factor") {
                goToSecondFactor(locale);
                return;
            }
            if (session.status === "failed") {
                await logout().catch(() => null);
                return;
            }
            const path = await resolveAppPostLoginPath({
                idToken: session.token,
                locale,
                fallbackPath: commonHomePath(locale),
            });
            if (!cancelled) {
                window.location.replace(path);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [user, loading, locale, queryClient]);
}

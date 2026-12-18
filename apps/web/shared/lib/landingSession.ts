import type { SessionSummary } from "@repo/auth/types";
import { commonHomeSuffix, isSingleLayout } from "@repo/next-config/app-layout";
import { resolvePanelHref } from "./pricingCta";

const SESSION_ROUTE = "/api/auth/session";

/** Any failure reads as a visitor: the header must never show an error for this. */
export async function fetchLandingSession(
    signal?: AbortSignal
): Promise<SessionSummary | null> {
    try {
        const response = await fetch(SESSION_ROUTE, {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" },
            signal,
        });
        if (!response.ok) {
            return null;
        }
        const body = (await response.json()) as {
            data?: SessionSummary | null;
        };
        return body.data ?? null;
    } catch {
        return null;
    }
}

export async function endLandingSession(): Promise<boolean> {
    try {
        const response = await fetch(SESSION_ROUTE, {
            method: "DELETE",
            credentials: "same-origin",
        });
        return response.ok;
    } catch {
        return false;
    }
}

export type SessionAreaLabel = "goToPanel" | "myArea" | "adminArea";

export type SessionLinks = {
    area: { href: string; label: SessionAreaLabel } | null;
    accountHref: string | null;
};

export function resolveSessionLinks({
    kind,
    locale,
    appUrl,
}: {
    kind: SessionSummary["kind"];
    locale: string;
    appUrl: string | undefined;
}): SessionLinks {
    const isAdmin = kind === "admin";
    const areaPath = isAdmin ? "/admin" : commonHomeSuffix();
    const accountPath = isAdmin ? "/admin/account" : "/account";
    const areaHref = resolvePanelHref({ appUrl, locale, path: areaPath });
    let label: SessionAreaLabel = "goToPanel";
    if (isAdmin) {
        label = "adminArea";
    } else if (isSingleLayout()) {
        label = "myArea";
    }
    return {
        area: areaHref ? { href: areaHref, label } : null,
        accountHref: resolvePanelHref({ appUrl, locale, path: accountPath }),
    };
}

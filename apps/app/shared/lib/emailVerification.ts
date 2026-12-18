import { postAuthRedirectTarget } from "@repo/auth/redirect";
import { locales } from "@repo/internationalization/utils";
import { commonHomePath, isCommonHomePath } from "@/shared/lib/localePath";

const CONFIRM_EMAIL_SEGMENT = "confirm-email";
const QUERY_OR_HASH = /[?#]/;
const MASK = "•••";

function appSegments(path: string): string[] {
    const [pathname = ""] = path.split(QUERY_OR_HASH);
    const segments = pathname.split("/").filter(Boolean);
    const [first] = segments;
    return first && locales.includes(first as (typeof locales)[number])
        ? segments.slice(1)
        : segments;
}

function isConfirmEmailPath(path: string): boolean {
    return appSegments(path)[0] === CONFIRM_EMAIL_SEGMENT;
}

function isLocaleHome(path: string): boolean {
    const [pathname = ""] = path.split(QUERY_OR_HASH);
    return appSegments(path).length === 0 || isCommonHomePath(pathname);
}

/**
 * Sanitized like every other post-auth destination, and never the confirm screen itself:
 * a confirmed account sent back to it would be sent on to the same place again.
 */
export function resolveConfirmEmailDestination(
    rawRedirect: string | null | undefined,
    locale: string
): string {
    const fallback = commonHomePath(locale);
    const target = postAuthRedirectTarget(rawRedirect ?? null, fallback);
    return isConfirmEmailPath(target) ? fallback : target;
}

export function buildConfirmEmailPath(
    locale: string,
    requestedPath: string | null | undefined
): string {
    const confirmPath = `/${locale}/${CONFIRM_EMAIL_SEGMENT}`;
    const destination = resolveConfirmEmailDestination(requestedPath, locale);

    if (isLocaleHome(destination)) {
        return confirmPath;
    }
    return `${confirmPath}?redirect=${encodeURIComponent(destination)}`;
}

/** Keeps the first and last character of the local part and the whole domain. */
export function maskEmail(email: string): string {
    const at = email.lastIndexOf("@");
    if (at <= 0) {
        return email;
    }

    const local = email.slice(0, at);
    const domain = email.slice(at);
    const last = local.length > 2 ? local.at(-1) : "";
    return `${local[0]}${MASK}${last}${domain}`;
}

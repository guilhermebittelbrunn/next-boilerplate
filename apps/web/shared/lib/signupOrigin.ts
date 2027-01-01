import {
    readSignupOrigin,
    signupOriginQuery,
} from "@repo/shared/utils/helpers/signupOrigin";
import { env } from "@/env";

const TRAILING_SLASHES = /\/+$/;
const ACCOUNT_ENTRY_PATH = /\/sign-(in|up)$/;
const QUERY_OR_HASH = /[?#]/;

export const readWebSignupOrigin = () =>
    readSignupOrigin(
        [env.NEXT_PUBLIC_APP_URL, env.NEXT_PUBLIC_WEB_URL].filter(
            (url): url is string => Boolean(url)
        )
    );

/** Links that lead to an account: sign-in, sign-up and the bare panel address. */
export function isAccountEntryHref(href: string): boolean {
    const [address = href] = href.split(QUERY_OR_HASH, 1);
    const path = address.replace(TRAILING_SLASHES, "");
    const appUrl = env.NEXT_PUBLIC_APP_URL?.replace(TRAILING_SLASHES, "");
    const ownPath = appUrl && path.startsWith(`${appUrl}/`);
    if (path.startsWith("/") || ownPath) {
        return ACCOUNT_ENTRY_PATH.test(path);
    }
    return Boolean(appUrl && path === appUrl);
}

/** Parameters the link already carries are kept as they are. */
export function withSignupOrigin(href: string, query: string): string {
    if (!query) {
        return href;
    }
    const [beforeHash = "", ...hash] = href.split("#");
    const [path = "", ...search] = beforeHash.split("?");
    const params = new URLSearchParams(search.join("?"));
    for (const [name, value] of new URLSearchParams(query)) {
        if (!params.has(name)) {
            params.set(name, value);
        }
    }
    const fragment = hash.length ? `#${hash.join("#")}` : "";
    return `${path}?${params.toString()}${fragment}`;
}

export const currentSignupOriginQuery = () =>
    signupOriginQuery(readWebSignupOrigin());

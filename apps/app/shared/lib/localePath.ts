import { locales } from "@repo/internationalization/utils";
import { commonHomeSuffix } from "@repo/next-config/app-layout";

/**
 * Prefixes an app path with `/${locale}` when it is not already locale-prefixed.
 * Use for `href`, `router.push`, and breadcrumbs so navigation stays on the active locale.
 */
export function withLocalePath(locale: string, path: string): string {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const isLocalePrefixed = locales.some(
        (l) => normalized === `/${l}` || normalized.startsWith(`/${l}/`)
    );
    if (isLocalePrefixed) {
        return normalized;
    }
    if (normalized === "/") {
        return `/${locale}${commonHomeSuffix()}`;
    }
    return `/${locale}${normalized}`;
}

/** The common panel home: `/{locale}` in the `split` layout, `/{locale}/dashboard` in `single`. */
export const commonHomePath = (locale: string): string =>
    withLocalePath(locale, "/");

/** True for the common home of any locale in the current layout, trailing slash tolerated. */
export function isCommonHomePath(path: string): boolean {
    const trimmed =
        path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
    return locales.some((locale) => trimmed === commonHomePath(locale));
}

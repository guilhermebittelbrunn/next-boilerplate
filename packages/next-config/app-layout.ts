/**
 * How the two front-ends share the address bar.
 *
 * - `split`: the landing (`apps/web`) and the panel (`apps/app`) answer on their own
 *   domains.
 * - `single`: the landing domain also serves the panel. `apps/web` rewrites the panel
 *   paths to the `apps/app` deployment (Next multi-zones), and the panel home moves to
 *   `/{locale}/dashboard` because `/{locale}` is the landing.
 *
 * Read from `NEXT_PUBLIC_APP_LAYOUT` (inlined at build, safe on client + server). Any
 * value other than `single`, including absent or empty, is `split`.
 */
export type AppLayout = "split" | "single";

export const DEFAULT_APP_LAYOUT: AppLayout = "split";

export function getAppLayout(): AppLayout {
    return process.env.NEXT_PUBLIC_APP_LAYOUT === "single"
        ? "single"
        : DEFAULT_APP_LAYOUT;
}

export function isSingleLayout(): boolean {
    return getAppLayout() === "single";
}

export const COMMON_HOME_SEGMENT = "dashboard";

/** What follows `/{locale}` in the panel home: nothing in `split`, `/dashboard` in `single`. */
export function commonHomeSuffix(): string {
    return isSingleLayout() ? `/${COMMON_HOME_SEGMENT}` : "";
}

/** The panel asks for its own build files here, so they do not collide with the landing's `/_next`. */
export const APP_ZONE_ASSET_PREFIX = "/app-static";

/**
 * First URL segment, after the locale, of every route under `apps/app/app/[locale]`.
 * A route the panel adds without listing its segment here answers the landing's 404 in
 * `single`; `apps/app/__tests__/appZoneContract.test.ts` fails until it is listed.
 */
export const APP_ZONE_LOCALE_SEGMENTS = [
    COMMON_HOME_SEGMENT,
    "entities",
    "account",
    "organization",
    "playground",
    "admin",
    "onboarding",
    "confirm-email",
    "sign-in",
    "sign-up",
    "forgot-password",
    "reset-password",
    "verify-email",
    "invite",
] as const;

export const APP_ZONE_PATH_PREFIXES = [
    "/api/auth",
    "/api/dictionary/app",
    APP_ZONE_ASSET_PREFIX,
] as const;

export const APP_ZONE_ROOT_FILES = [
    "/favicon.ico",
    "/icon.png",
    "/apple-icon.png",
] as const;

const appZoneLocaleSegments: ReadonlySet<string> = new Set(
    APP_ZONE_LOCALE_SEGMENTS
);
const appZoneRootFiles: ReadonlySet<string> = new Set(APP_ZONE_ROOT_FILES);

/** Same rule as the sources of `buildAppZoneRewrites`: the path belongs to the panel. */
export function isAppZonePath(pathname: string): boolean {
    if (appZoneRootFiles.has(pathname)) {
        return true;
    }
    if (
        APP_ZONE_PATH_PREFIXES.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
        )
    ) {
        return true;
    }
    const [, locale, segment] = pathname.split("/");
    return Boolean(locale) && appZoneLocaleSegments.has(segment ?? "");
}

export type AppZoneRewrite = { source: string; destination: string };

function parseZoneOrigin(destination: string | undefined): string | null {
    const raw = destination?.trim();
    if (!raw) {
        return null;
    }
    try {
        const url = new URL(raw);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            return null;
        }
        return url.origin;
    } catch {
        return null;
    }
}

/**
 * Rewrites the landing applies in `single`, every one 1:1 so the panel receives the
 * public path. An empty or invalid destination yields none: the panel paths then fall
 * through to the landing's 404 instead of failing the build.
 */
export function buildAppZoneRewrites(
    destination: string | undefined
): AppZoneRewrite[] {
    const origin = parseZoneOrigin(destination);
    if (!origin) {
        return [];
    }
    const samePath = (path: string): AppZoneRewrite => ({
        source: path,
        destination: `${origin}${path}`,
    });
    // On Vercel an empty `/:path*` keeps its slash in the destination (`/pt-br/sign-in/`),
    // and the panel's redirect back to `/pt-br/sign-in` lands on this rewrite again in a
    // loop. `next start` does not do this, so the bare path gets a rewrite of its own.
    const withSubpaths = (path: string): AppZoneRewrite[] => [
        samePath(path),
        samePath(`${path}/:path+`),
    ];
    return [
        ...APP_ZONE_LOCALE_SEGMENTS.flatMap((segment) =>
            withSubpaths(`/:locale/${segment}`)
        ),
        ...APP_ZONE_PATH_PREFIXES.flatMap(withSubpaths),
        ...APP_ZONE_ROOT_FILES.map(samePath),
    ];
}

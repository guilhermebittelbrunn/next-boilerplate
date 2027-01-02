"use server";

import { analyticsPolicySources } from "@repo/analytics/policy-sources";
import {
    getDefaultLocale,
    LOCALE_REQUEST_HEADER,
    toPublishedPath,
} from "@repo/internationalization/utils";
import {
    buildAppZoneRewrites,
    isAppZonePath,
    isSingleLayout,
} from "@repo/next-config/app-layout";
import { getBrandLogoOrigin } from "@repo/next-config/brand";
import { secure } from "@repo/security";
import { cspReportUrl } from "@repo/security/csp-report";
import {
    applySecurityHeaders,
    buildBrowserAppOptions,
} from "@repo/security/middleware";
import { handleClientError, preferenceCookieOptions } from "@repo/shared/utils";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/env";

const IDENTITY_TOOLKIT_ORIGIN = "https://identitytoolkit.googleapis.com";
/** Refreshes the ID token roughly hourly; blocking it kills the session long after sign-in. */
const SECURE_TOKEN_ORIGIN = "https://securetoken.googleapis.com";
/** Account avatars in the signed-in header: Google profile photos and uploaded files. */
const ACCOUNT_AVATAR_ORIGINS = [
    "https://lh3.googleusercontent.com",
    "https://storage.googleapis.com",
];

const firebaseAuthOrigin = env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
    ? `https://${env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN}`
    : null;
/**
 * Prefer 127.0.0.1 over localhost when filling this in: the responses carry HSTS, and a
 * policy installed for localhost would also cover an emulator served from localhost,
 * upgrading its plain-http origin to https. 127.0.0.1 is a separate host and escapes it.
 */
const authEmulatorOrigin = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST
    ? `http://${env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST}`
    : null;
const brandLogoOrigin = getBrandLogoOrigin();

const analytics = analyticsPolicySources(env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

const securityOptions = buildBrowserAppOptions({
    scriptSrc: analytics.scriptSrc,
    connectSrc: [
        env.NEXT_PUBLIC_API_URL ?? "",
        IDENTITY_TOOLKIT_ORIGIN,
        SECURE_TOKEN_ORIGIN,
        ...(authEmulatorOrigin ? [authEmulatorOrigin] : []),
        ...analytics.connectSrc,
    ],
    imgSrc: [
        ...ACCOUNT_AVATAR_ORIGINS,
        ...analytics.imgSrc,
        ...(brandLogoOrigin ? [brandLogoOrigin] : []),
    ],
    frameSrc: [
        ...(firebaseAuthOrigin ? [firebaseAuthOrigin] : []),
        ...(authEmulatorOrigin ? [authEmulatorOrigin] : []),
    ],
});

/**
 * The landing carries whatever marketing scripts a fork bolts on, and the cost of a
 * wrong policy here is a blank page for anonymous visitors. Reporting first surfaces
 * the real origins in the API log without taking the site down while they are found.
 */
const securityFlags = {
    reportOnly: env.CSP_ENFORCEMENT_ENABLED?.trim().toLowerCase() !== "true",
    reportUrl: cspReportUrl(env.NEXT_PUBLIC_API_URL),
};

// Without a usable APP_ZONE_URL there is no rewrite, and the landing serves these paths
// itself (its own sign-in, its 404), so they keep the landing's headers.
const rewritesToAppZone = (pathname: string) =>
    isSingleLayout() &&
    isAppZonePath(pathname) &&
    buildAppZoneRewrites(process.env.APP_ZONE_URL).length > 0;

export const config = {
    // matcher tells Next.js which routes to run the proxy on. This runs on all
    // routes except for static assets. Proxy always runs on Node.
    matcher: [
        "/((?!_next/static|_next/image|robots.txt|sitemap.xml|showcase/).*)",
    ],
};

// The root layout lives under `[locale]`, so these reach it with the path standing in for the
// locale and Next answers its own unlocalized 404. Rewriting keeps the URL and the 404 status
// while the localized not-found page renders inside the landing layout.
const ROOT_NOT_FOUND_PATHS = new Set(["/favicon.ico", "/api"]);

function isApiPath(pathname: string): boolean {
    return pathname.startsWith("/api/");
}

// Next serves the static icons of `app/[locale]/` once, under `/-/`, with `-` standing in for
// the locale. Redirecting that path to a locale prefix lands on a page that does not exist.
// Only the icon files skip the checks: anything else under `/-/` would reach `[locale]`
// with "-" as the locale, including the generated Open Graph image.
const STATIC_METADATA_ICON_PATH = /^\/-\/(apple-)?icon[^/]*$/;

function isStaticMetadataPath(pathname: string): boolean {
    return STATIC_METADATA_ICON_PATH.test(pathname);
}

// Custom middleware for Arcjet security checks
const arcjetMiddleware = async (request: NextRequest) => {
    if (!env.ARCJET_KEY) {
        return;
    }

    try {
        await secure(
            [
                // See https://docs.arcjet.com/bot-protection/identifying-bots
                "CATEGORY:SEARCH_ENGINE", // Allow search engines
                "CATEGORY:PREVIEW", // Allow preview links to show OG images
                "CATEGORY:MONITOR", // Allow uptime monitoring services
                "CATEGORY:AI", // Allow AI crawlers and assistants, as robots.txt does
                "CATEGORY:FEEDFETCHER", // Allow RSS readers to fetch the blog feed
            ],
            request
        );
    } catch (error) {
        const message = handleClientError(error);
        return NextResponse.json({ error: message }, { status: 403 });
    }
};

export default async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    // Rewritten to the app deployment, which answers with its own headers, locale
    // cookie and bot check; doing it here too would duplicate them on the response.
    if (rewritesToAppZone(pathname)) {
        return NextResponse.next();
    }
    if (ROOT_NOT_FOUND_PATHS.has(pathname)) {
        return applySecurityHeaders(
            rewriteToDefaultLocale(request),
            securityOptions,
            securityFlags
        );
    }
    // Route handlers and static metadata files need no locale and no bot check, only the
    // headers every response carries.
    if (isApiPath(pathname) || isStaticMetadataPath(pathname)) {
        return applySecurityHeaders(
            NextResponse.next(),
            securityOptions,
            securityFlags
        );
    }

    return applySecurityHeaders(
        await route(request),
        securityOptions,
        securityFlags
    );
}

// No locale cookie here: a browser fetching /favicon.ico on its own must not replace the
// language the visitor picked.
function rewriteToDefaultLocale(request: NextRequest) {
    const defaultLocale = getDefaultLocale();
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(LOCALE_REQUEST_HEADER, defaultLocale);
    return NextResponse.rewrite(
        new URL(`/${defaultLocale}${request.nextUrl.pathname}`, request.url),
        { request: { headers: requestHeaders } }
    );
}

async function route(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    const cookieStore = await cookies();
    const localeCookie = preferenceCookieOptions(request.nextUrl.protocol);

    const { locale: currentLocale, pathname: publishedPath } = toPublishedPath(
        pathname,
        request.cookies.get("x-locale")?.value
    );
    cookieStore.set("x-locale", currentLocale, localeCookie);
    if (publishedPath !== pathname) {
        return NextResponse.redirect(
            new URL(`${publishedPath}${search}`, request.url)
        );
    }

    // TODO: Add Firebase Auth middleware here
    // Example:
    // const token = await getFirebaseToken(request);
    // if (!token && isProtectedRoute(request)) {
    //   return NextResponse.redirect(new URL("/sign-in", request.url));
    // }

    const arcjetResponse = await arcjetMiddleware(request);

    if (arcjetResponse) {
        return arcjetResponse;
    }

    // Server components cannot read the URL, and the cookie set above only reaches the
    // next request. Set, never appended: a value the browser sent must not reach them.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(LOCALE_REQUEST_HEADER, currentLocale);
    return NextResponse.next({ request: { headers: requestHeaders } });
}

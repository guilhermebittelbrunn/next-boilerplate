/** biome-ignore-all lint/style/noMagicNumbers: the statuses, sizes and item counts are the values under test. */
import { createServer } from "node:http";

export const WEB = "https://web.example.com";
export const APP = "https://app.example.com";
export const API = "https://api.example.com";
export const PREVIEW = "https://web-git-main.vercel.app";
export const FIREBASE = { project: "demo-project", key: "AIzaFakeKey_123" };
export const SPLIT = { web: WEB, app: APP, api: API, firebase: FIREBASE };
export const SINGLE = { ...SPLIT, app: WEB };

const HOSTS = new Set([
    "web.example.com",
    "app.example.com",
    "api.example.com",
    "firestore.googleapis.com",
    "web-git-main.vercel.app",
]);

const LOCALES = ["pt-br", "en", "es"];
const PAGES = ["", "/pricing", "/contact", "/legal/privacy", "/legal/terms"];

export const SECURITY_HEADERS = {
    "strict-transport-security": "max-age=31536000; includeSubDomains",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "SAMEORIGIN",
};
const CSP = { "content-security-policy": "default-src 'self'" };

export const rulesRefusal = () => ({
    status: 403,
    body: {
        error: {
            code: 403,
            status: "PERMISSION_DENIED",
            message: "Missing or insufficient permissions.",
        },
    },
});

export const page = (body = "", headers = {}, status = 200) => ({
    status,
    headers: { "content-type": "text/html", ...headers },
    body,
});

export const landingHtml = (locale, extra = "") => `<html><head>
<title>Acme</title>
<meta content="${WEB}/${locale}/opengraph-image?a=1&amp;b=2" property="og:image"/>
<script src="/_next/static/chunks/landing.js?dpl=abc"></script>
</head><body><h1>Acme</h1><a href="https://github.com/next-boilerplate/x">demo-next-boilerplate next-boilerplate.com</a>${extra}
<script>self.__data = "next-boilerplate modelo do boilerplate"</script></body></html>`;

export const signInHtml = (extra = "") =>
    `<html><head><script src="/app-static/_next/static/chunks/panel.js"></script></head><body>Acme ${extra}</body></html>`;

export const signInHeaders = {
    ...SECURITY_HEADERS,
    ...CSP,
    "x-robots-tag": "noindex, nofollow",
};

const landingHeaders = {
    ...SECURITY_HEADERS,
    "content-security-policy-report-only": "default-src 'self'",
};

const sitemapXml = () =>
    `<urlset>${LOCALES.flatMap((locale) =>
        PAGES.map((path) => `<url><loc>${WEB}/${locale}${path}</loc></url>`)
    ).join("")}</urlset>`;

const API_HEADERS = {
    ...SECURITY_HEADERS,
    ...CSP,
    "x-robots-tag": "noindex",
    "content-type": "application/json",
};

const apiResponse = ({ url, method, headers }) => {
    if (headers.origin) {
        return method === "OPTIONS"
            ? { status: 204, headers: API_HEADERS }
            : {
                  status: 403,
                  headers: API_HEADERS,
                  body: { error: { code: "AUTH_FORBIDDEN_ORIGIN" } },
              };
    }
    return url.pathname === "/health"
        ? { status: 200, headers: API_HEADERS, body: { status: "ok" } }
        : {
              status: 404,
              headers: API_HEADERS,
              body: { error: { code: "NOT_FOUND" } },
          };
};

const frontResponse = ({ url }) => {
    const { pathname } = url;
    const [, locale] = pathname.split("/");
    if (pathname === "/robots.txt") {
        return {
            status: 200,
            body: `User-Agent: *\nAllow: /\n\nSitemap: ${WEB}/sitemap.xml\n`,
        };
    }
    if (pathname === "/sitemap.xml") {
        return { status: 200, body: sitemapXml() };
    }
    if (pathname.endsWith(".map")) {
        return { status: 404 };
    }
    if (pathname.endsWith("/opengraph-image")) {
        return {
            status: 200,
            headers: { "content-type": "image/png" },
            body: "png",
        };
    }
    if (pathname.endsWith("/sign-in")) {
        return page(signInHtml(), signInHeaders);
    }
    if (pathname.includes("/account/")) {
        return {
            status: 307,
            headers: { location: `/${locale}/sign-in?redirect=x` },
        };
    }
    if (pathname.endsWith("production-smoke-not-found")) {
        return page("not found", landingHeaders, 404);
    }
    return page(landingHtml(locale), landingHeaders);
};

const respond = (request) => {
    const { protocol, host } = request.url;
    if (host === "firestore.googleapis.com") {
        return rulesRefusal();
    }
    if (protocol === "http:") {
        return { status: 308, headers: { location: `https://${host}/` } };
    }
    return host === "api.example.com"
        ? apiResponse(request)
        : frontResponse(request);
};

const noOverride = () => null;

/**
 * A local server standing in for landing, panel, API and Firestore. `globalThis.fetch`
 * is pointed at it, so https, http and Google addresses are exercised without TLS.
 */
export async function startFakeProduct() {
    const realFetch = globalThis.fetch;
    const state = { override: noOverride, down: new Set(), requests: [] };

    const server = createServer((incoming, outgoing) => {
        const request = {
            url: new URL(incoming.headers["x-original-url"]),
            method: incoming.method,
            headers: incoming.headers,
        };
        state.requests.push(request);
        const answer = state.override(request) ?? respond(request);
        const body =
            typeof answer.body === "object"
                ? JSON.stringify(answer.body)
                : answer.body;
        outgoing.writeHead(answer.status, answer.headers);
        outgoing.end(body);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const local = `http://127.0.0.1:${server.address().port}/`;

    globalThis.fetch = (input, init) => {
        const url = new URL(input);
        if (state.down.has(url.host) || !HOSTS.has(url.host)) {
            return Promise.reject(
                new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } })
            );
        }
        return realFetch(local, {
            ...init,
            headers: { ...init.headers, "x-original-url": url.href },
        });
    };

    return {
        state,
        reset() {
            state.override = noOverride;
            state.down = new Set();
            state.requests = [];
        },
        async close() {
            globalThis.fetch = realFetch;
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
        },
    };
}

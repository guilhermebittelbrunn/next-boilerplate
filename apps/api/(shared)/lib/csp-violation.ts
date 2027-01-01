import type { RawCspReport } from "../validation/csp-report.schema";

export type CspViolation = {
    directive: string;
    blocked: string;
    pageOrigin: string;
    pagePath: string;
    disposition: "enforce" | "report";
};

const MAX_FIELD_LENGTH = 200;

// Covers the extension schemes of the three engines and the masked URL Safari reports.
const EXTENSION_SOURCE = /^(?:[a-z-]*extension|webkit-masked-url)(?::|$)/i;

const DIRECTIVES = new Set([
    "default-src",
    "script-src",
    "script-src-elem",
    "script-src-attr",
    "style-src",
    "style-src-elem",
    "style-src-attr",
    "img-src",
    "font-src",
    "connect-src",
    "media-src",
    "object-src",
    "frame-src",
    "child-src",
    "worker-src",
    "manifest-src",
    "base-uri",
    "form-action",
    "frame-ancestors",
]);

const BLOCKED_KEYWORDS = new Set([
    "inline",
    "eval",
    "wasm-eval",
    "self",
    "data",
    "blob",
    "filesystem",
    "about",
]);
const ORIGIN_PROTOCOLS = new Set(["http:", "https:", "ws:", "wss:"]);
const PAGE_PROTOCOLS = new Set(["http:", "https:"]);
const OPAQUE_PROTOCOLS = new Set(["data:", "blob:", "filesystem:"]);

/**
 * Lowercase words and short numbers, joined by hyphens. Anything else may be an
 * identifier or a token, and is masked.
 */
const WORD_SEGMENT = /^(?:[a-z]{1,24}|\d{1,4})(?:-(?:[a-z]{1,24}|\d{1,4}))*$/;

function summarizeBlocked(value: string): string {
    if (BLOCKED_KEYWORDS.has(value)) {
        return value;
    }
    const url = URL.parse(value);
    if (url && ORIGIN_PROTOCOLS.has(url.protocol)) {
        return url.origin.slice(0, MAX_FIELD_LENGTH);
    }
    if (url && OPAQUE_PROTOCOLS.has(url.protocol)) {
        return url.protocol.slice(0, -1);
    }
    return "other";
}

function maskPath(pathname: string): string {
    return pathname
        .split("/")
        .map((segment) =>
            segment === "" || WORD_SEGMENT.test(segment) ? segment : "*"
        )
        .join("/")
        .slice(0, MAX_FIELD_LENGTH);
}

/** `null` for what must not be logged: extensions, unknown directives, pages of other sites. */
export function toCspViolation(
    report: RawCspReport,
    allowedOrigins: string[]
): CspViolation | null {
    const { directive, blocked, source } = report;
    if (EXTENSION_SOURCE.test(blocked) || EXTENSION_SOURCE.test(source)) {
        return null;
    }

    const page = URL.parse(report.page);
    if (
        !(
            DIRECTIVES.has(directive) &&
            page &&
            PAGE_PROTOCOLS.has(page.protocol) &&
            allowedOrigins.includes(page.origin)
        )
    ) {
        return null;
    }

    return {
        directive,
        blocked: summarizeBlocked(blocked),
        pageOrigin: page.origin,
        pagePath: maskPath(page.pathname),
        disposition: report.disposition === "enforce" ? "enforce" : "report",
    };
}

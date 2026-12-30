export const LINK_TARGET_MAX_LENGTH = 2048;
export type LinkTarget = { kind: "internal" | "external"; href: string };

const PLACEHOLDER_ORIGIN = "http://placeholder.invalid";
// The URL parser reads `\` as `/` and drops tabs and line breaks, so these are refused
// before anything is parsed: `/\t/host` would otherwise turn into a host.
const UNSAFE_CHARACTERS = /[\s\\\p{Cc}]/u;
const HTTPS_PREFIX = /^https:\/\//i;

function parseInternal(value: string): LinkTarget | null {
    if (value.startsWith("//")) {
        return null;
    }
    // `/x/..//host` only shows its `//` once the dot segments are resolved.
    const { pathname } = new URL(value, PLACEHOLDER_ORIGIN);
    return pathname.includes("//") ? null : { kind: "internal", href: value };
}

function parseExternal(value: string): LinkTarget | null {
    if (!HTTPS_PREFIX.test(value)) {
        return null;
    }
    try {
        const url = new URL(value);
        return url.username || url.password
            ? null
            : { kind: "external", href: value };
    } catch {
        return null;
    }
}

/** `null` when the value is not a safe `https` address nor a path inside the product. */
export function parseLinkTarget(raw: string): LinkTarget | null {
    if (
        !raw ||
        raw.length > LINK_TARGET_MAX_LENGTH ||
        UNSAFE_CHARACTERS.test(raw)
    ) {
        return null;
    }
    return raw.startsWith("/") ? parseInternal(raw) : parseExternal(raw);
}

// Kept free of `@/env` so the boot check can import it.
const DEFAULT_AI_BASE_URL = "https://ai-gateway.vercel.sh/v1";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const TRAILING_SLASHES = /\/+$/;

/**
 * Empty means the default. `null` refuses a value that would send the key and the
 * person's text in the clear, or that is not a URL at all.
 */
export function resolveAiBaseUrl(raw: string | undefined): string | null {
    if (!raw) {
        return DEFAULT_AI_BASE_URL;
    }
    try {
        const { protocol, hostname } = new URL(raw);
        const secure =
            protocol === "https:" ||
            (protocol === "http:" && LOCAL_HOSTS.has(hostname));
        return secure ? raw.replace(TRAILING_SLASHES, "") : null;
    } catch {
        return null;
    }
}

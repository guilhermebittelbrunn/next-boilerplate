export const SIGNUP_ORIGIN_PARAMS = {
    source: "utm_source",
    medium: "utm_medium",
    campaign: "utm_campaign",
    referrer: "referrer_domain",
} as const;

export const SIGNUP_ORIGIN_MAX_LENGTH = 100;

const HOSTNAME = /^(?:[a-z0-9-]+\.)+[a-z0-9-]{2,}$/;
const LEADING_WWW = /^www\./;
const WHITESPACE = /\s+/g;
const CONTROL_AND_FORMAT = /\p{C}/gu;
const WEB_PROTOCOLS = new Set(["http:", "https:"]);

export type SignupOriginValue = {
    source?: string;
    medium?: string;
    campaign?: string;
    referrer?: string;
};

const normalizeText = (value: unknown): string | undefined => {
    if (typeof value !== "string") {
        return;
    }
    const clean = value
        .replace(WHITESPACE, " ")
        .replace(CONTROL_AND_FORMAT, "")
        .trim()
        .toLowerCase();
    return (
        Array.from(clean).slice(0, SIGNUP_ORIGIN_MAX_LENGTH).join("").trim() ||
        undefined
    );
};

const normalizeHost = (value: unknown): string | undefined => {
    const host = normalizeText(value)?.replace(LEADING_WWW, "");
    return host && HOSTNAME.test(host) ? host : undefined;
};

/** Never throws and never rejects: a badly tagged link must not cost a sign-up. */
export function parseSignupOrigin(
    value: unknown
): SignupOriginValue | undefined {
    if (!value || typeof value !== "object") {
        return;
    }
    const input = value as Record<string, unknown>;
    const source = normalizeText(input.source);
    const medium = normalizeText(input.medium);
    const campaign = normalizeText(input.campaign);

    const origin: SignupOriginValue = {
        ...(source ? { source } : {}),
        ...(medium ? { medium } : {}),
        ...(campaign ? { campaign } : {}),
    };
    if (Object.keys(origin).length > 0) {
        return origin;
    }

    const referrer = normalizeHost(input.referrer);
    return referrer ? { referrer } : undefined;
}

const hostOf = (url: string): string | undefined => {
    try {
        const { protocol, hostname } = new URL(url);
        return WEB_PROTOCOLS.has(protocol)
            ? normalizeHost(hostname)
            : undefined;
    } catch {
        return;
    }
};

/**
 * UTM parameters win over the referring domain. `ownHosts` takes host names or full
 * addresses of the product itself, which never count as where someone came from.
 */
export function resolveSignupOrigin({
    search,
    referrer,
    ownHosts,
}: {
    search: string;
    referrer: string;
    ownHosts: readonly string[];
}): SignupOriginValue | undefined {
    const params = new URLSearchParams(search);
    const own = new Set(
        ownHosts.map((host) =>
            host.includes("://")
                ? hostOf(host)
                : host.toLowerCase().replace(LEADING_WWW, "")
        )
    );
    const external = (host: string | undefined) =>
        host && !own.has(host) ? host : undefined;

    return parseSignupOrigin({
        source: params.get(SIGNUP_ORIGIN_PARAMS.source),
        medium: params.get(SIGNUP_ORIGIN_PARAMS.medium),
        campaign: params.get(SIGNUP_ORIGIN_PARAMS.campaign),
        referrer:
            external(
                normalizeHost(params.get(SIGNUP_ORIGIN_PARAMS.referrer))
            ) ?? external(hostOf(referrer)),
    });
}

export function signupOriginQuery(
    origin: SignupOriginValue | undefined
): string {
    const params = new URLSearchParams();
    for (const [field, param] of Object.entries(SIGNUP_ORIGIN_PARAMS)) {
        const value = origin?.[field as keyof SignupOriginValue];
        if (value) {
            params.set(param, value);
        }
    }
    return params.toString();
}

// Read once, when the document loads: client-side navigation drops the query, and nothing
// may be stored in the browser.
const entry =
    typeof window === "undefined"
        ? { search: "", referrer: "", host: "" }
        : {
              search: window.location.search,
              referrer: document.referrer,
              host: window.location.hostname ?? "",
          };

export const readSignupOrigin = (ownHosts: readonly string[]) =>
    resolveSignupOrigin({ ...entry, ownHosts: [...ownHosts, entry.host] });

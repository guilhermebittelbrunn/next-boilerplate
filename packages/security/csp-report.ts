/** Path of the route in the API that receives the reports. */
export const CSP_REPORTS_PATH = "/csp-reports";

const TRAILING_SLASHES = /\/+$/;
// The URL goes verbatim into two headers, where a quote, `;` or `,` would open a value of its own.
const PLAIN_URL = /^https?:\/\/[\w.:[\]/%~-]+$/;

export function cspReportUrl(apiUrl: string | undefined): string | undefined {
    const base = apiUrl?.trim().replace(TRAILING_SLASHES, "");
    return base && PLAIN_URL.test(base)
        ? `${base}${CSP_REPORTS_PATH}`
        : undefined;
}

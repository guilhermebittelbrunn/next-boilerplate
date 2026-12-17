import {
    sessionDELETE,
    sessionPOST,
    sessionSummaryGET,
} from "@repo/auth/session-routes";
import { HTTP_STATUS } from "@repo/shared/utils";
import { sessionAuthority } from "@/lib/server/sessionAuthority";
import { sessionSummaryReader } from "@/lib/server/sessionSummaryReader";
import { configuredApiUrl } from "@/shared/lib/apiUrl";

/**
 * Cross-app session cookie endpoint. Logic lives in `@repo/auth/session-routes`
 * so web + app stay in sync (mints a Firebase session cookie shared across the
 * registrable domain; DELETE signs this browser out and leaves the account's other
 * sessions alive).
 */
export function POST(request: Request) {
    // Without the API the panel layouts cannot confirm any session, so minting one would
    // only send the browser back and forth between the panel and sign-in.
    if (!configuredApiUrl()) {
        return Response.json(
            { error: { code: "API_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }
    return sessionPOST(request, sessionAuthority);
}

export function DELETE(request: Request) {
    return sessionDELETE(request, sessionAuthority);
}

export function GET(request: Request) {
    return sessionSummaryGET(request, sessionSummaryReader);
}

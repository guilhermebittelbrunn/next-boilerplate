import {
    sessionDELETE,
    sessionPOST,
    sessionSummaryGET,
} from "@repo/auth/session-routes";
import { sessionAuthority } from "@/shared/lib/sessionAuthority";
import { sessionSummaryReader } from "@/shared/lib/sessionSummaryReader";

/**
 * Cross-app session cookie endpoint (mirrors apps/app). Logic lives in
 * `@repo/auth/session-routes` so the web can mint the shared session cookie too.
 */
export function POST(request: Request) {
    return sessionPOST(request, sessionAuthority);
}

export function DELETE(request: Request) {
    return sessionDELETE(request, sessionAuthority);
}

export function GET(request: Request) {
    return sessionSummaryGET(request, sessionSummaryReader);
}

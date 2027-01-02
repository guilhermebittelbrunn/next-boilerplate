import {
    checkRateLimit,
    type RateLimitBlockReason,
    type RateLimitBudget,
} from "@repo/security";
import { CSP_REPORTS_PATH } from "@repo/security/csp-report";
import {
    applySecurityHeaders,
    buildApiOptions,
} from "@repo/security/middleware";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import {
    generateRequestId,
    REQUEST_ID_HEADER,
} from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
    isUnprovenCookieWrite,
    MUTATING_METHODS,
} from "@/(shared)/lib/cookie-write-origin";
import {
    buildCorsHeaders,
    isOriginAllowed,
    resolveAllowedOrigins,
} from "@/(shared)/lib/cors";
import { createLogBudget } from "@/(shared)/lib/log-budget";
import { rateLimitSubject } from "@/(shared)/lib/rate-limit-subject";
import { env } from "@/env";

const NO_CONTENT = 204;

const allowedOrigins = resolveAllowedOrigins(
    env.CORS_ORIGIN,
    process.env.NODE_ENV === "production"
);

const securityOptions = buildApiOptions();

/** Anyone can post to these. Their own buckets keep a noisy page off the anonymous writes. */
const PUBLIC_REPORT_SUBJECTS = new Map([
    [CSP_REPORTS_PATH, "csp-report"],
    ["/client-errors", "client-error"],
]);
const REPORT_REFUSAL_LINES_LIMIT = 10;
const REPORT_REFUSAL_WINDOW_MS = 600_000;
const claimReportRefusalLine = createLogBudget({
    maxLines: REPORT_REFUSAL_LINES_LIMIT,
    windowMs: REPORT_REFUSAL_WINDOW_MS,
});

/**
 * Two budgets. Every POST/PUT/PATCH/DELETE counts in the standard one (60 a minute per
 * address and actor), so a new mutating endpoint is limited without being listed here.
 * The paths below count in the strict one instead (20 a minute per address), never in
 * both: each spends the project's Identity Toolkit quota, sends mail, writes billed
 * storage or charges money on the fork's account.
 *
 * Account entry and recovery endpoints have no guard to hang a budget on. `/auth/me` is
 * authenticated and on the hot path, so it stays off: GETs only count when listed here.
 * The GET on `/auth/sign-in/email-link` stays off for the same reason: every visit to the
 * sign-in screen reads it, and it only describes the configuration. So does the GET on
 * `/auth/sign-up`, which the front-end servers send from their own addresses.
 *
 * `/files` is the exception that is authenticated: a guard is no budget when the caller
 * is a legitimate user in a loop, and every accepted request writes to the fork's bucket
 * and is billed as storage and egress. `/attachments` is another: each call authorizes a
 * write straight to the bucket. The two data-rights endpoints are the same kind of
 * exception: the export reads the whole dossier on every call, and the deletion spends
 * Identity Toolkit quota on each password attempt. The email change request spends it
 * too, and sends two emails on top. Changing or setting the password spends it as well,
 * and the payment endpoints open a session on the provider for each call.
 *
 * `/payments/catalog` stays off the list on purpose: the landing's server asks for it on
 * behalf of every visitor, from one address, so a per-address budget would throttle the
 * page itself. Its cache already keeps the provider out of the request path.
 *
 * `/contact` is public and every accepted request sends an email to the fork's support
 * inbox, billed by the provider. The visitor's browser calls it, so the address counted
 * is the visitor's.
 *
 * `/waitlist` is public too, and every new address costs one confirmation email. Only its
 * POST counts. `/waitlist/leave` is public and consumes a token. Without `ARCJET_KEY` the
 * honeypot field and the one-document-per-address id are all that is left.
 * `/email-preferences/unsubscribe` is public and consumes a token for the same reason.
 *
 * `/feedback` sends a notice to the support inbox on every accepted POST and counts only the
 * POST; the admin list reads the same path. The daily ceiling per person holds without a budget.
 *
 * Organization invitations: `/organization/invitations` sends an email on every accepted
 * POST and counts only the POST, since the team page reads it after every change.
 * `/invitations/preview` is public and answers whether a token is live, `/invitations/accept`
 * consumes one. The pending ceiling and the resend interval still hold without a budget.
 * The admin's `/users/invitations` and its public `preview` and `accept` follow the same
 * rule, with the resend interval alone.
 *
 * The email verification code counts only the POST that sends mail and the confirmation,
 * since the confirm screen reads the challenge every time it opens. Its resend interval,
 * hourly send ceiling and attempt limit live in the challenge document, so they hold
 * without `ARCJET_KEY`; the budget only adds a per-address cap on top.
 *
 * The second factor challenge and the account routes that take an authenticator code are
 * guessing surfaces: the per-session attempt limit stops one session, the budget stops a
 * caller that keeps opening new ones.
 *
 * `/ai/generations` calls a paid model. Only its POST counts, since the GET is read every
 * time the playground opens.
 *
 * Matched exactly: a neighbour of a listed path falls back to the standard budget.
 */
const STRICT_RATE_LIMITED_PATHS = [
    "/auth/sign-in",
    "/auth/sign-up",
    "/auth/sign-in/provider",
    "/auth/sign-in/email-link/request",
    "/auth/password/reset-request",
    "/auth/password/reset",
    "/auth/email-verification/send",
    "/auth/email-verification/confirm",
    "/auth/email-change/confirm",
    "/auth/email-verification/code",
    "/auth/email-verification/code/confirm",
    "/files",
    "/attachments",
    "/account/export",
    "/account/deletion",
    "/account/email",
    "/account/password",
    "/account/password/set",
    "/auth/second-factor/verify",
    "/account/second-factor/enable",
    "/account/second-factor/disable",
    "/account/second-factor/recovery-codes",
    "/contact",
    "/waitlist",
    "/waitlist/leave",
    "/email-preferences/unsubscribe",
    "/organization/invitations",
    "/invitations/preview",
    "/invitations/accept",
    "/users/invitations",
    "/users/invitations/preview",
    "/users/invitations/accept",
    "/payments/checkout",
    "/payments/portal",
    "/payments/withdrawals",
    "/ai/generations",
    "/feedback",
];

/** Listed paths that count only these methods; every other listed path counts any method. */
const STRICT_RATE_LIMITED_METHODS = new Map<string, readonly string[]>([
    ["/organization/invitations", ["POST"]],
    ["/users/invitations", ["POST"]],
    ["/auth/email-verification/code", ["POST"]],
    ["/auth/sign-up", ["POST"]],
    ["/auth/sign-in/provider", ["POST"]],
    ["/waitlist", ["POST"]],
    ["/ai/generations", ["POST"]],
    ["/feedback", ["POST"]],
    ["/payments/withdrawals", ["POST"]],
]);

/** Stripe and Resend retry from a handful of addresses; a 429 here is a lost event. */
const RATE_LIMIT_EXEMPT_PATHS = ["/webhooks/payments", "/webhooks/email"];

function rateLimitBudgetFor(request: NextRequest): RateLimitBudget | null {
    const { pathname } = request.nextUrl;
    if (STRICT_RATE_LIMITED_PATHS.includes(pathname)) {
        const methods = STRICT_RATE_LIMITED_METHODS.get(pathname);
        if (methods === undefined || methods.includes(request.method)) {
            return "strict";
        }
    }
    if (RATE_LIMIT_EXEMPT_PATHS.includes(pathname)) {
        return null;
    }
    return MUTATING_METHODS.has(request.method) ? "standard" : null;
}

type OriginRefusalReason = "origin" | "missing-origin";

const publicReportSubject = (request: NextRequest): string | undefined =>
    PUBLIC_REPORT_SUBJECTS.get(request.nextUrl.pathname);

const isCspReportDelivery = (request: NextRequest): boolean =>
    request.method === "POST" && request.nextUrl.pathname === CSP_REPORTS_PATH;

/**
 * Our pages send `Referrer-Policy: no-referrer`, so a report outside CORS mode arrives with
 * the literal "null". The route reads no session, so there it counts as an absent origin.
 */
function readOrigin(request: NextRequest): string | null {
    const origin = request.headers.get("origin");
    return origin === "null" && isCspReportDelivery(request) ? null : origin;
}

async function subjectFor(
    request: NextRequest,
    budget: RateLimitBudget
): Promise<string | undefined> {
    if (budget !== "standard") {
        return;
    }
    return publicReportSubject(request) ?? (await rateLimitSubject(request));
}

/** Single line, stable prefix, no address, header or body: blocking is not a reason to start retaining personal data. */
function logBlocked(
    reason: RateLimitBlockReason | OriginRefusalReason,
    request: NextRequest,
    requestId: string
): void {
    // Anyone can post a report: a line per refusal would trade one flood of lines for another.
    const subject = publicReportSubject(request);
    if (subject && claimReportRefusalLine(`${subject} ${reason}`) !== "write") {
        return;
    }
    logEvent("security", "blocked", {
        reason,
        path: request.nextUrl.pathname,
        method: request.method,
        requestId,
    });
}

function withRequestId<T extends Response>(response: T, requestId: string): T {
    response.headers.set(REQUEST_ID_HEADER, requestId);
    return response;
}

function withSecurityHeaders<T extends Response>(response: T): T {
    return applySecurityHeaders(response, securityOptions, { noIndex: true });
}

function withCors<T extends Response>(response: T, origin: string | null): T {
    for (const [name, value] of Object.entries(buildCorsHeaders(origin))) {
        response.headers.set(name, value);
    }
    return response;
}

function refuseOrigin(
    request: NextRequest,
    requestId: string,
    reason: OriginRefusalReason = "origin"
): NextResponse {
    logBlocked(reason, request, requestId);

    // A preflight has no body the browser would read; withholding
    // `Access-Control-Allow-Origin` is itself the refusal.
    if (request.method === "OPTIONS") {
        return new NextResponse(null, { status: NO_CONTENT });
    }

    return NextResponse.json(
        { error: { code: "AUTH_FORBIDDEN_ORIGIN" } },
        { status: HTTP_STATUS.FORBIDDEN }
    );
}

function refuseRateLimit(retryAfterSeconds: number | null): NextResponse {
    const response = NextResponse.json(
        { error: { code: "AUTH_RATE_LIMITED" } },
        { status: HTTP_STATUS.TOO_MANY_REQUESTS }
    );

    if (retryAfterSeconds !== null) {
        response.headers.set("Retry-After", String(retryAfterSeconds));
    }

    return response;
}

export async function proxy(request: NextRequest) {
    // Always generated here, never read from the caller: honouring an inbound value
    // would let a client forge log lines under an identifier of its choosing.
    const requestId = generateRequestId();
    const origin = readOrigin(request);

    if (!isOriginAllowed(origin, allowedOrigins)) {
        return withRequestId(
            withSecurityHeaders(
                withCors(refuseOrigin(request, requestId), null)
            ),
            requestId
        );
    }

    if (!isCspReportDelivery(request) && isUnprovenCookieWrite(request)) {
        return withRequestId(
            withSecurityHeaders(
                withCors(
                    refuseOrigin(request, requestId, "missing-origin"),
                    null
                )
            ),
            requestId
        );
    }

    if (request.method === "OPTIONS") {
        return withRequestId(
            withSecurityHeaders(
                withCors(new NextResponse(null, { status: NO_CONTENT }), origin)
            ),
            requestId
        );
    }

    const budget = rateLimitBudgetFor(request);
    if (budget) {
        const decision = await checkRateLimit(request, {
            budget,
            subject: await subjectFor(request, budget),
        });

        if (!decision.allowed) {
            logBlocked(decision.reason, request, requestId);
            return withRequestId(
                withSecurityHeaders(
                    withCors(
                        refuseRateLimit(decision.retryAfterSeconds),
                        origin
                    )
                ),
                requestId
            );
        }
    }

    const forwardedHeaders = new Headers(request.headers);
    forwardedHeaders.set(REQUEST_ID_HEADER, requestId);

    return withRequestId(
        withSecurityHeaders(
            withCors(
                NextResponse.next({ request: { headers: forwardedHeaders } }),
                origin
            )
        ),
        requestId
    );
}

export const config = {
    matcher: "/:path*",
};

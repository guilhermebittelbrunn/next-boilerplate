import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { resolveAllowedOrigins } from "@/(shared)/lib/cors";
import {
    type CspViolation,
    toCspViolation,
} from "@/(shared)/lib/csp-violation";
import { createLogBudget } from "@/(shared)/lib/log-budget";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { parseCspReports } from "@/(shared)/validation/csp-report.schema";
import { env } from "@/env";

const NO_CONTENT = 204;
const MAX_LINES_PER_WINDOW = 50;
const WINDOW_MS = 600_000;

const allowedOrigins = resolveAllowedOrigins(
    env.CORS_ORIGIN,
    process.env.NODE_ENV === "production"
);
const claimLine = createLogBudget({
    maxLines: MAX_LINES_PER_WINDOW,
    windowMs: WINDOW_MS,
});

function record({
    directive,
    blocked,
    pageOrigin,
    pagePath,
    disposition,
}: CspViolation): void {
    // The path stays out of the key: one missing origin across many pages is one line,
    // not enough of them to crowd out the next origin.
    const claim = claimLine(
        [disposition, directive, blocked, pageOrigin].join(" ")
    );
    if (claim === "write") {
        logEvent("security", "csp-violation", {
            directive,
            blocked,
            page: `${pageOrigin}${pagePath}`,
            disposition,
        });
    } else if (claim === "exhausted") {
        logEvent("security", "csp-violation-limit", {
            lines: MAX_LINES_PER_WINDOW,
        });
    }
}

/** Public: the browser sends a report with no credential, and nothing is read or stored. */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const reports = parseCspReports(parsedBody.value);
    if (!reports) {
        return Response.json(
            { error: { code: "VALIDATION_FAILED" } },
            { status: HTTP_STATUS.BAD_REQUEST }
        );
    }

    for (const report of reports) {
        const violation = toCspViolation(report, allowedOrigins);
        if (violation) {
            record(violation);
        }
    }

    return new Response(null, { status: NO_CONTENT });
}

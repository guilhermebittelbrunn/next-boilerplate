import { captureClientError } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { after } from "next/server";
import { toClientError } from "@/(shared)/lib/client-error";
import { createLogBudget } from "@/(shared)/lib/log-budget";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { parseClientError } from "@/(shared)/validation/client-error.schema";

const NO_CONTENT = 204;
const MAX_BODY_BYTES = 32_768;
const MAX_REPORTS_PER_WINDOW = 20;
const WINDOW_MS = 600_000;

const claimReport = createLogBudget({
    maxLines: MAX_REPORTS_PER_WINDOW,
    windowMs: WINDOW_MS,
});

/** Public: the page that broke may have no session, and nothing is read or stored. */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req, MAX_BODY_BYTES);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const report = parseClientError(parsedBody.value);
    if (!report) {
        return Response.json(
            { error: { code: "VALIDATION_FAILED" } },
            { status: HTTP_STATUS.BAD_REQUEST }
        );
    }

    const error = toClientError(report);
    const { app, page, type } = error;
    const claim = claimReport(
        JSON.stringify([app, page, type, error.frames.at(-1)])
    );
    if (claim === "write") {
        // The line stays without a collector here: it is the only trace when just the front-end has one.
        logEvent("request", "client-failed", { app, page, type });
        after(() => captureClientError(error));
    } else if (claim === "exhausted") {
        logEvent("request", "client-failed-limit", {
            reports: MAX_REPORTS_PER_WINDOW,
        });
    }

    return new Response(null, { status: NO_CONTENT });
}

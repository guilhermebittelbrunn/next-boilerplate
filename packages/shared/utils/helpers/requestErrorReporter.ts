import { captureRequestError, type ErrorApp } from "./errorCollector";
import { logEvent } from "./log";
import { REQUEST_ID_HEADER } from "./request-id";

/**
 * Structural on purpose: the shape matches what Next hands `onRequestError`, but this
 * package must not depend on the framework to say so.
 */
type ErrorRequest = Readonly<{
    path: string;
    method: string;
    headers?: Record<string, string | string[] | undefined>;
}>;

type ErrorContext = Readonly<{ routeType: string }>;

/**
 * The runtime hands over the path with its query string attached, and a query string
 * carries whatever the caller typed — a search term, an address, a token. Only the
 * part before the `?` is safe to retain.
 */
function pathWithoutQuery(path: string | undefined): string | undefined {
    return path?.split("?")[0];
}

function headerValue(
    headers: ErrorRequest["headers"],
    name: string
): string | undefined {
    const raw = headers?.[name];
    return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * A client that closes the connection mid-render surfaces as a plain `Error` raised by
 * React's stream writer, without a dedicated name, so the message is the only marker.
 * The names cover the same event when it comes from Next's own response adapter.
 */
const CLIENT_DISCONNECT_MESSAGES = new Set([
    "The destination stream errored while writing data.",
    "The destination stream closed early.",
]);
const CLIENT_DISCONNECT_NAMES = new Set(["AbortError", "ResponseAborted"]);

function isClientDisconnect(error: unknown): boolean {
    if (!(error instanceof Error)) {
        return false;
    }
    return (
        CLIENT_DISCONNECT_NAMES.has(error.name) ||
        CLIENT_DISCONNECT_MESSAGES.has(error.message)
    );
}

/**
 * Unlike a deliberate log, an unhandled error is printed by the runtime anyway, so
 * passing the object to stdout adds correlation rather than exposure. The collector
 * gets less: the type and the frames, never the message, which can carry personal
 * data. The request id on the structured line joins the two.
 *
 * A client disconnect is not a server failure: it gets a short line, kept so that a
 * spike stays countable, with no stack and nothing sent to the collector.
 */
export function createRequestErrorReporter(app: ErrorApp) {
    return async function reportRequestError(
        error: unknown,
        request: ErrorRequest,
        context: ErrorContext
    ): Promise<void> {
        const method = request?.method;
        const path = pathWithoutQuery(request?.path);
        const routeType = context?.routeType;
        const requestId = headerValue(request?.headers, REQUEST_ID_HEADER);

        if (isClientDisconnect(error)) {
            logEvent("request", "aborted", {
                app,
                method,
                path,
                routeType,
                requestId,
            });
            return;
        }

        const digest = (error as { digest?: string } | null)?.digest;
        logEvent("request", "failed", {
            app,
            method,
            path,
            routeType,
            digest,
            requestId,
        });
        console.error(error);

        await captureRequestError({
            error,
            app,
            method,
            path,
            routeType,
            digest,
            requestId,
        });
    };
}

import { type LogFields, type LogScope, logEvent } from "./log";

export type CollectorDsnState = "absent" | "malformed" | "valid";

type CollectorTarget = Readonly<{
    endpoint: string;
    publicKey: string;
    secretKey?: string;
}>;

export type ErrorApp = "api" | "app" | "web";

export type RequestErrorInput = Readonly<{
    error: unknown;
    app: ErrorApp;
    method?: string;
    path?: string;
    routeType?: string;
    digest?: string;
    requestId?: string;
}>;

const COLLECTOR_TIMEOUT_MS = 2000;
const MS_PER_SECOND = 1000;
const MAX_FRAMES = 50;
const MAX_TAG_LENGTH = 199;
const COLLECTOR_CLIENT = "repo-shared/1.0";
const STACK_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;

type StackFrame = {
    function?: string;
    filename: string;
    lineno: number;
    colno: number;
    in_app: boolean;
};

type DsnParse =
    | { state: "absent" }
    | { state: "malformed" }
    | { state: "valid"; target: CollectorTarget };

/**
 * DSN format: `{protocol}://{publicKey}[:{secretKey}]@{host}{pathPrefix}/{projectId}`.
 * The project id is an opaque string, so only its presence is checked. A value that
 * cannot be read switches reporting off instead of failing: the collector is optional
 * and must never take the server down with it.
 */
function readDsn(value: unknown): DsnParse {
    if (typeof value !== "string" || value.trim() === "") {
        return { state: "absent" };
    }

    let url: URL;
    try {
        url = new URL(value.trim());
    } catch {
        return { state: "malformed" };
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { state: "malformed" };
    }
    if (!url.username) {
        return { state: "malformed" };
    }

    const segments = url.pathname.split("/").filter(Boolean);
    const projectId = segments.pop();
    if (!projectId) {
        return { state: "malformed" };
    }

    const pathPrefix = segments.length > 0 ? `/${segments.join("/")}` : "";

    let publicKey: string;
    let secretKey: string | undefined;
    try {
        publicKey = decodeURIComponent(url.username);
        secretKey = url.password ? decodeURIComponent(url.password) : undefined;
    } catch {
        return { state: "malformed" };
    }

    return {
        state: "valid",
        target: {
            endpoint: `${url.protocol}//${url.host}${pathPrefix}/api/${projectId}/envelope/`,
            publicKey,
            secretKey,
        },
    };
}

export function parseCollectorDsn(value: unknown): CollectorTarget | undefined {
    const parsed = readDsn(value);
    return parsed.state === "valid" ? parsed.target : undefined;
}

export function collectorDsnState(value: unknown): CollectorDsnState {
    return readDsn(value).state;
}

function newEventId(): string {
    return crypto.randomUUID().replaceAll("-", "");
}

/**
 * Only the `at …` lines are kept. The lines before them repeat the error message,
 * which can carry personal data (a document path with a uid, an address echoed by a
 * provider) and stays in the platform log instead.
 */
function stackFrames(error: unknown): StackFrame[] {
    const stack = error instanceof Error ? error.stack : undefined;
    if (typeof stack !== "string") {
        return [];
    }

    const frames: StackFrame[] = [];
    for (const line of stack.split("\n")) {
        const match = STACK_FRAME.exec(line);
        if (!match) {
            continue;
        }
        const [, fn, filename, lineno, colno] = match;
        frames.push({
            ...(fn ? { function: fn } : {}),
            filename,
            lineno: Number(lineno),
            colno: Number(colno),
            in_app: !filename.includes("node_modules"),
        });
        if (frames.length === MAX_FRAMES) {
            break;
        }
    }

    // The collector expects the oldest call first; a V8 stack lists the newest first.
    return frames.reverse();
}

function errorType(error: unknown): string {
    if (error instanceof Error) {
        return error.name || "Error";
    }
    return "NonError";
}

function definedTags(
    tags: Record<string, string | undefined>
): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(tags)) {
        if (value) {
            result[key] = value.slice(0, MAX_TAG_LENGTH);
        }
    }
    return result;
}

function definedExtra(fields: LogFields | undefined): LogFields {
    const result: LogFields = {};
    for (const [key, value] of Object.entries(fields ?? {})) {
        if (value !== undefined && value !== null) {
            result[key] = value;
        }
    }
    return result;
}

function runtimeAttributes(): Record<string, string> {
    const environment = process.env.VERCEL_ENV || process.env.NODE_ENV;
    const release = process.env.VERCEL_GIT_COMMIT_SHA;
    return {
        ...(environment ? { environment } : {}),
        ...(release ? { release } : {}),
    };
}

function serializeEnvelope(
    eventId: string,
    event: Record<string, unknown>
): string {
    const payload = JSON.stringify(event);
    const header = JSON.stringify({
        event_id: eventId,
        sent_at: new Date().toISOString(),
    });
    const itemHeader = JSON.stringify({
        type: "event",
        length: new TextEncoder().encode(payload).length,
    });
    return `${header}\n${itemHeader}\n${payload}\n`;
}

export function buildExceptionEnvelope(input: RequestErrorInput): string {
    const eventId = newEventId();
    const frames = stackFrames(input.error);
    const transaction = [input.method, input.path].filter(Boolean).join(" ");

    return serializeEnvelope(eventId, {
        event_id: eventId,
        timestamp: Date.now() / MS_PER_SECOND,
        platform: "node",
        level: "error",
        ...runtimeAttributes(),
        ...(transaction ? { transaction } : {}),
        tags: definedTags({
            app: input.app,
            routeType: input.routeType,
            method: input.method,
            requestId: input.requestId,
            digest: input.digest,
        }),
        exception: {
            values: [
                {
                    type: errorType(input.error),
                    ...(frames.length > 0 ? { stacktrace: { frames } } : {}),
                },
            ],
        },
    });
}

export function buildMessageEnvelope(input: {
    scope: LogScope;
    event: string;
    fields?: LogFields;
}): string {
    const eventId = newEventId();

    return serializeEnvelope(eventId, {
        event_id: eventId,
        timestamp: Date.now() / MS_PER_SECOND,
        platform: "node",
        level: "error",
        ...runtimeAttributes(),
        logentry: { formatted: `[${input.scope}] ${input.event}` },
        tags: definedTags({ scope: input.scope, event: input.event }),
        extra: definedExtra(input.fields),
        fingerprint: [input.scope, input.event],
    });
}

function authHeader(target: CollectorTarget): string {
    const secret = target.secretKey
        ? `, sentry_secret=${target.secretKey}`
        : "";
    return `Sentry sentry_version=7, sentry_client=${COLLECTOR_CLIENT}, sentry_key=${target.publicKey}${secret}`;
}

async function sendEnvelope(
    target: CollectorTarget,
    body: string
): Promise<void> {
    try {
        const response = await fetch(target.endpoint, {
            method: "POST",
            headers: {
                "content-type": "application/x-sentry-envelope",
                "x-sentry-auth": authHeader(target),
            },
            body,
            signal: AbortSignal.timeout(COLLECTOR_TIMEOUT_MS),
        });
        await response.body?.cancel().catch(() => {
            // the status is already known; a body that refuses to close changes nothing
        });
        if (!response.ok) {
            logEvent("request", "collector-failed", {
                reason: "status",
                status: response.status,
            });
        }
    } catch (error) {
        const reason =
            (error as { name?: string } | null)?.name === "TimeoutError"
                ? "timeout"
                : "network";
        logEvent("request", "collector-failed", { reason });
    }
}

/**
 * Awaited by the caller on purpose: a serverless function can be frozen as soon as
 * the response is sent, taking a detached promise with it. The timeout bounds what
 * that wait can cost, and nothing here throws back into the request.
 */
export async function captureRequestError(
    input: RequestErrorInput
): Promise<void> {
    const target = parseCollectorDsn(process.env.SENTRY_DSN);
    if (!target) {
        return;
    }
    let body: string;
    try {
        body = buildExceptionEnvelope(input);
    } catch {
        logEvent("request", "collector-failed", { reason: "build" });
        return;
    }
    await sendEnvelope(target, body);
}

/**
 * For a failure the code already handles but someone must hear about: the log line is
 * written as with `logEvent`, and the same event goes to the collector when one is set.
 */
export async function alertEvent(
    scope: LogScope,
    event: string,
    fields?: LogFields
): Promise<void> {
    logEvent(scope, event, fields);

    const target = parseCollectorDsn(process.env.SENTRY_DSN);
    if (!target) {
        return;
    }
    await sendEnvelope(target, buildMessageEnvelope({ scope, event, fields }));
}

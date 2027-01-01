import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import {
    alertEvent,
    buildClientErrorEnvelope,
    buildExceptionEnvelope,
    buildMessageEnvelope,
    captureClientError,
    captureRequestError,
    collectorDsnState,
    parseCollectorDsn,
} from "../utils/helpers/errorCollector";

const VALID_DSN = "https://public-key@o1.ingest.sentry.io/123";
const EVENT_ID = /^[0-9a-f]{32}$/;
const ENVELOPE_LINES = ["header", "item header", "event", "trailing newline"];
const SECRET_MESSAGE = "user alguem@example.com not found at users/uid-42";

const parseEnvelope = (body: string) => {
    const lines = body.split("\n");
    return {
        lines,
        header: JSON.parse(lines[0] ?? "{}"),
        itemHeader: JSON.parse(lines[1] ?? "{}"),
        event: JSON.parse(lines[2] ?? "{}"),
    };
};

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        // read by the assertions below, kept out of the test output
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("parseCollectorDsn / collectorDsnState", () => {
    it.each([undefined, null, true, "", "   "])(
        "treats %j as absent",
        (value) => {
            expect(collectorDsnState(value)).toBe("absent");
            expect(parseCollectorDsn(value)).toBeUndefined();
        }
    );

    it.each([
        "nope",
        "ftp://key@host/1",
        "https://host/1",
        "https://key@host",
        "https://key@host/",
    ])("treats %s as malformed", (value) => {
        expect(collectorDsnState(value)).toBe("malformed");
        expect(parseCollectorDsn(value)).toBeUndefined();
    });

    it("builds the envelope endpoint of a hosted DSN", () => {
        expect(parseCollectorDsn(VALID_DSN)).toEqual({
            endpoint: "https://o1.ingest.sentry.io/api/123/envelope/",
            publicKey: "public-key",
            secretKey: undefined,
        });
        expect(collectorDsnState(VALID_DSN)).toBe("valid");
    });

    it("keeps the path prefix and the port of a self-hosted DSN", () => {
        expect(
            parseCollectorDsn("http://k@127.0.0.1:9999/prefix/42")?.endpoint
        ).toBe("http://127.0.0.1:9999/prefix/api/42/envelope/");
    });

    it("accepts a non-numeric project id, which the protocol types as a string", () => {
        expect(parseCollectorDsn("https://k@host/abc")?.endpoint).toBe(
            "https://host/api/abc/envelope/"
        );
    });

    it("reads the deprecated secret key when present", () => {
        expect(parseCollectorDsn("https://k:s@host/1")?.secretKey).toBe("s");
    });

    it.each([
        "https://a%zz@host/1",
        "https://key:b%zz@host/1",
        "https://%@host/1",
    ])(
        "treats %s, whose percent-encoding cannot be decoded, as malformed without throwing",
        (value) => {
            expect(() => collectorDsnState(value)).not.toThrow();
            expect(collectorDsnState(value)).toBe("malformed");
            expect(parseCollectorDsn(value)).toBeUndefined();
        }
    );

    it("decodes a percent-encoded key", () => {
        expect(parseCollectorDsn("https://a%2Bb:c%40d@host/1")).toMatchObject({
            publicKey: "a+b",
            secretKey: "c@d",
        });
    });
});

describe("buildExceptionEnvelope", () => {
    const failure = () => {
        const error = new TypeError(SECRET_MESSAGE);
        error.stack = [
            `TypeError: ${SECRET_MESSAGE}`,
            "    at innerMost (/srv/app/.next/server/chunks/a.js:10:5)",
            "    at async middle (/srv/app/node_modules/next/dist/server.js:20:7)",
            "    at /srv/app/.next/server/chunks/b.js:30:9",
        ].join("\n");
        return error;
    };

    const build = () =>
        buildExceptionEnvelope({
            error: failure(),
            app: "app",
            method: "GET",
            path: "/pt-br/admin",
            routeType: "render",
            digest: "1837465920",
            requestId: "req-1",
        });

    it("writes an envelope header, an item header and the event", () => {
        const { lines, header, itemHeader, event } = parseEnvelope(build());

        expect(lines).toHaveLength(ENVELOPE_LINES.length);
        expect(lines.at(-1)).toBe("");
        expect(header.event_id).toMatch(EVENT_ID);
        expect(header.event_id).toBe(event.event_id);
        expect(typeof header.sent_at).toBe("string");
        expect(itemHeader).toEqual({
            type: "event",
            length: new TextEncoder().encode(lines[2]).length,
        });
        expect(event.platform).toBe("node");
        expect(event.level).toBe("error");
        expect(typeof event.timestamp).toBe("number");
    });

    it("sends the type and the frames oldest first", () => {
        const { event } = parseEnvelope(build());
        const [exception] = event.exception.values;

        expect(exception.type).toBe("TypeError");
        expect(exception.value).toBeUndefined();
        expect(exception.stacktrace.frames).toEqual([
            {
                filename: "/srv/app/.next/server/chunks/b.js",
                lineno: 30,
                colno: 9,
                in_app: true,
            },
            {
                function: "async middle",
                filename: "/srv/app/node_modules/next/dist/server.js",
                lineno: 20,
                colno: 7,
                in_app: false,
            },
            {
                function: "innerMost",
                filename: "/srv/app/.next/server/chunks/a.js",
                lineno: 10,
                colno: 5,
                in_app: true,
            },
        ]);
    });

    it("tags the request and never carries the error message", () => {
        const body = build();
        const { event } = parseEnvelope(body);

        expect(event.transaction).toBe("GET /pt-br/admin");
        expect(event.tags).toEqual({
            app: "app",
            routeType: "render",
            method: "GET",
            requestId: "req-1",
            digest: "1837465920",
        });
        expect(body).not.toContain(SECRET_MESSAGE);
        expect(body).not.toContain("alguem@example.com");
    });

    it("drops frames without a file position and keeps the rest", () => {
        const error = new Error(SECRET_MESSAGE);
        error.stack = [
            `Error: ${SECRET_MESSAGE}`,
            "    at Array.map (<anonymous>)",
            "    at new Promise (native)",
            "    at eval (eval at run (/srv/app/a.js:3:7), <anonymous>:1:1)",
            "    at run (/srv/app/a.js:3:7)",
        ].join("\n");

        const body = buildExceptionEnvelope({ error, app: "api" });
        const { event } = parseEnvelope(body);
        const frames = event.exception.values[0].stacktrace.frames;

        expect(frames).toHaveLength(2);
        expect(frames.at(-1).function).toBe("eval");
        expect(frames[0]).toEqual({
            function: "run",
            filename: "/srv/app/a.js",
            lineno: 3,
            colno: 7,
            in_app: true,
        });
        expect(body).not.toContain("<anonymous>)");
        expect(body).not.toContain("native");
        expect(body).not.toContain(SECRET_MESSAGE);
    });

    it("omits the stack trace when no line has a file position", () => {
        const error = new Error(SECRET_MESSAGE);
        error.stack = `Error: ${SECRET_MESSAGE}\n    at Array.map (<anonymous>)`;
        const { event } = parseEnvelope(
            buildExceptionEnvelope({ error, app: "api" })
        );

        expect(event.exception.values).toEqual([{ type: "Error" }]);
    });

    it("omits the stack trace for a value that is not an error", () => {
        const { event } = parseEnvelope(
            buildExceptionEnvelope({ error: "just a string", app: "web" })
        );

        expect(event.exception.values).toEqual([{ type: "NonError" }]);
        expect(event.transaction).toBeUndefined();
        expect(event.tags).toEqual({ app: "web" });
    });

    it("leaves release and environment out when the platform does not set them", () => {
        vi.stubEnv("VERCEL_ENV", "");
        vi.stubEnv("NODE_ENV", "");
        vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
        const { event } = parseEnvelope(build());

        expect(event).not.toHaveProperty("environment");
        expect(event).not.toHaveProperty("release");
    });
});

describe("buildMessageEnvelope", () => {
    it("groups by scope and event, with the fields as extra data", () => {
        const { event } = parseEnvelope(
            buildMessageEnvelope({
                scope: "payments",
                event: "webhook-handler-failed",
                fields: {
                    eventType: "invoice.paid",
                    requestId: "req-2",
                    missing: undefined,
                    empty: null,
                },
            })
        );

        expect(event.logentry).toEqual({
            formatted: "[payments] webhook-handler-failed",
        });
        expect(event.tags).toEqual({
            scope: "payments",
            event: "webhook-handler-failed",
        });
        expect(event.extra).toEqual({
            eventType: "invoice.paid",
            requestId: "req-2",
        });
        expect(event.fingerprint).toEqual([
            "payments",
            "webhook-handler-failed",
        ]);
    });
});

describe("captureRequestError", () => {
    const input = { error: new Error(SECRET_MESSAGE), app: "api" } as const;

    it.each([undefined, ""])(
        "does not touch the network when the DSN is %j",
        async (dsn) => {
            vi.stubEnv("SENTRY_DSN", dsn as string);
            const fetchSpy = vi.fn();
            vi.stubGlobal("fetch", fetchSpy);

            await captureRequestError(input);

            expect(fetchSpy).not.toHaveBeenCalled();
            expect(warn).not.toHaveBeenCalled();
        }
    );

    it("does not touch the network when the DSN key has an invalid percent-encoding", async () => {
        vi.stubEnv("SENTRY_DSN", "https://a%zz@host/1");
        const fetchSpy = vi.fn();
        vi.stubGlobal("fetch", fetchSpy);

        await expect(captureRequestError(input)).resolves.toBeUndefined();

        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("does not touch the network when the DSN is malformed", async () => {
        vi.stubEnv("SENTRY_DSN", "https://host/1");
        const fetchSpy = vi.fn();
        vi.stubGlobal("fetch", fetchSpy);

        await captureRequestError(input);

        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("posts the envelope with the auth header", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
        vi.stubGlobal("fetch", fetchSpy);

        await captureRequestError(input);

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [url, init] = fetchSpy.mock.calls[0] as unknown as [
            string,
            RequestInit & { headers: Record<string, string> },
        ];
        expect(url).toBe("https://o1.ingest.sentry.io/api/123/envelope/");
        expect(init.method).toBe("POST");
        expect(init.headers["content-type"]).toBe(
            "application/x-sentry-envelope"
        );
        expect(init.headers["x-sentry-auth"]).toBe(
            "Sentry sentry_version=7, sentry_client=repo-shared/1.0, sentry_key=public-key"
        );
        expect(init.body).not.toContain(SECRET_MESSAGE);
        expect(warn).not.toHaveBeenCalled();
    });

    it("passes the secret key along when the DSN has one", async () => {
        vi.stubEnv("SENTRY_DSN", "https://k:s@host/1");
        const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
        vi.stubGlobal("fetch", fetchSpy);

        await captureRequestError(input);

        const [, init] = fetchSpy.mock.calls[0] as unknown as [
            string,
            { headers: Record<string, string> },
        ];
        expect(init.headers["x-sentry-auth"]).toContain("sentry_secret=s");
    });

    it("logs a rejected status without throwing", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("no", { status: 500 }))
        );

        await expect(captureRequestError(input)).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith(
            "[request] collector-failed reason=status status=500"
        );
    });

    it("logs a network failure without throwing", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        vi.stubGlobal(
            "fetch",
            vi.fn().mockRejectedValue(new TypeError("fetch failed"))
        );

        await expect(captureRequestError(input)).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith(
            "[request] collector-failed reason=network"
        );
    });

    it("logs a timeout without throwing", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockRejectedValue(
                    new DOMException("timed out", "TimeoutError")
                )
        );

        await expect(captureRequestError(input)).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith(
            "[request] collector-failed reason=timeout"
        );
    });

    it("bounds the wait with an abort signal", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
        vi.stubGlobal("fetch", fetchSpy);

        await captureRequestError(input);

        const [, init] = fetchSpy.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(init.signal).toBeInstanceOf(AbortSignal);
    });
});

describe("alertEvent", () => {
    it("writes the log line and stays offline without a DSN", async () => {
        vi.stubEnv("SENTRY_DSN", "");
        const fetchSpy = vi.fn();
        vi.stubGlobal("fetch", fetchSpy);

        await alertEvent("payments", "webhook-handler-failed", {
            requestId: "r",
        });

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-handler-failed requestId=r"
        );
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("writes the log line and stays offline when the DSN key has an invalid percent-encoding", async () => {
        vi.stubEnv("SENTRY_DSN", "https://a%zz@host/1");
        const fetchSpy = vi.fn();
        vi.stubGlobal("fetch", fetchSpy);

        await expect(
            alertEvent("payments", "webhook-handler-failed", { requestId: "r" })
        ).resolves.toBeUndefined();

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-handler-failed requestId=r"
        );
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("writes the log line and sends the event with a DSN", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);
        const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
        vi.stubGlobal("fetch", fetchSpy);

        await alertEvent("payments", "webhook-handler-failed", {
            requestId: "r",
        });

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-handler-failed requestId=r"
        );
        expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
});

describe("browser errors", () => {
    const input = {
        app: "web" as const,
        page: "/pt-br/contact",
        type: "TypeError",
        frames: [
            {
                function: "Page",
                filename: "/_next/static/chunks/a.js",
                lineno: 1,
                colno: 2,
                in_app: true,
            },
        ],
    };

    it("builds an event with no message, release or request data", () => {
        vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "api-commit");

        const { event } = parseEnvelope(buildClientErrorEnvelope(input));

        expect(event.platform).toBe("javascript");
        expect(event.transaction).toBe("/pt-br/contact");
        expect(event.tags).toEqual({ app: "web", runtime: "browser" });
        expect(event.release).toBeUndefined();
        expect(event.exception.values).toEqual([
            { type: "TypeError", stacktrace: { frames: input.frames } },
        ]);
    });

    it("stays off the network without a collector", async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
        vi.stubEnv("SENTRY_DSN", "");

        await captureClientError(input);

        expect(fetchMock).not.toHaveBeenCalled();
    });
});

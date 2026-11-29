import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import { createRequestErrorReporter } from "../utils/helpers/requestErrorReporter";

const VALID_DSN = "https://public-key@o1.ingest.sentry.io/123";

const request = {
    path: "/pt-br/admin?search=alguem%40example.com",
    method: "GET",
    headers: { "x-request-id": "req-1" },
};
const context = { routeType: "render" };

const reportRequestError = createRequestErrorReporter("app");

let warn: MockInstance<typeof console.warn>;
let error: MockInstance<typeof console.error>;
let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        // read by the assertions below, kept out of the test output
    });
    error = vi.spyOn(console, "error").mockImplementation(() => {
        // read by the assertions below, kept out of the test output
    });
    fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const named = (name: string, message = "aborted") =>
    Object.assign(new Error(message), { name });

describe("client disconnects", () => {
    it.each([
        [
            "React write error",
            new Error("The destination stream errored while writing data."),
        ],
        [
            "React early close",
            new Error("The destination stream closed early."),
        ],
        ["AbortError", named("AbortError")],
        ["ResponseAborted", named("ResponseAborted")],
    ])(
        "logs a %s as aborted, without stack or report",
        async (_, disconnect) => {
            vi.stubEnv("SENTRY_DSN", VALID_DSN);

            await reportRequestError(disconnect, request, context);

            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledWith(
                "[request] aborted app=app method=GET path=/pt-br/admin routeType=render requestId=req-1"
            );
            expect(error).not.toHaveBeenCalled();
            expect(fetchSpy).not.toHaveBeenCalled();
        }
    );
});

describe("server failures", () => {
    it("logs the line and the object, and stays offline without a DSN", async () => {
        const failure = Object.assign(new Error("boom"), {
            digest: "1837465920",
        });

        await reportRequestError(failure, request, context);

        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=app method=GET path=/pt-br/admin routeType=render digest=1837465920 requestId=req-1"
        );
        expect(error).toHaveBeenCalledWith(failure);
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("reports to the collector when a DSN is set", async () => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);

        await reportRequestError(new Error("boom"), request, context);

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
        expect(String(init.body)).not.toContain("search");
        expect(String(init.body)).not.toContain("boom");
    });

    it.each(["just a string", null])("survives %j", async (value) => {
        vi.stubEnv("SENTRY_DSN", VALID_DSN);

        await expect(
            reportRequestError(value, request, context)
        ).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=app method=GET path=/pt-br/admin routeType=render requestId=req-1"
        );
    });
});

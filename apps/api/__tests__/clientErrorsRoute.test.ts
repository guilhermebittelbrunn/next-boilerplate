import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { afterMock } = vi.hoisted(() => ({ afterMock: vi.fn() }));

vi.mock("next/server", () => ({
    after: (task: () => unknown) => afterMock(task),
}));

const NO_CONTENT = 204;
const CEILING = 20;
const DISTINCT_REPORTS = 200;
const TOO_MANY_FRAMES = 51;
const OVER_BODY_CAP = 33_000;

const report = (page = "/pt-br") => ({
    app: "app",
    page,
    type: "TypeError",
    frames: [],
});

let warn: ReturnType<typeof spyOnWarn>;
const fetchMock = vi.fn();

function spyOnWarn() {
    return vi.spyOn(console, "warn").mockImplementation(vi.fn());
}

const linesOf = (event: string) =>
    warn.mock.calls.filter((call: unknown[]) =>
        String(call[0]).includes(`${event} `)
    );

async function loadRoute() {
    const { POST } = await import("@/app/(routes)/client-errors/route");
    return (body: unknown) =>
        POST(
            new Request("http://localhost:3002/client-errors", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: typeof body === "string" ? body : JSON.stringify(body),
            })
        );
}

const runDeferred = () =>
    Promise.all(afterMock.mock.calls.map(([task]) => task()));

beforeEach(() => {
    vi.resetModules();
    afterMock.mockReset();
    fetchMock.mockReset().mockResolvedValue(new Response(null));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("SENTRY_DSN", "https://key@collector.example.com/1");
    warn = spyOnWarn();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    warn.mockRestore();
});

describe("POST /client-errors", () => {
    it("sends a repeated failure to the collector once", async () => {
        const post = await loadRoute();

        const first = await post(report());
        const second = await post(report());
        await runDeferred();

        expect([first.status, second.status]).toEqual([NO_CONTENT, NO_CONTENT]);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(linesOf("client-failed")).toHaveLength(1);
    });

    it("stops at the ceiling and says so once", async () => {
        const post = await loadRoute();

        for (let index = 0; index < DISTINCT_REPORTS; index++) {
            await post(report(`/pt-br/${index}`));
        }
        await runDeferred();

        expect(fetchMock).toHaveBeenCalledTimes(CEILING);
        expect(linesOf("client-failed")).toHaveLength(CEILING);
        expect(linesOf("client-failed-limit")).toHaveLength(1);
    });

    it("answers the same without a collector, logging but not sending", async () => {
        vi.stubEnv("SENTRY_DSN", "");
        const post = await loadRoute();

        const response = await post(report());
        await runDeferred();

        expect(response.status).toBe(NO_CONTENT);
        expect(await response.text()).toBe("");
        expect(linesOf("client-failed")).toHaveLength(1);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        ["not JSON", "{", HTTP_STATUS.BAD_REQUEST],
        [
            "an unknown app",
            { ...report(), app: "api" },
            HTTP_STATUS.BAD_REQUEST,
        ],
        ["no page", { ...report(), page: undefined }, HTTP_STATUS.BAD_REQUEST],
        [
            "51 frames",
            {
                ...report(),
                frames: new Array(TOO_MANY_FRAMES).fill({
                    filename: "a",
                    lineno: 1,
                    colno: 1,
                }),
            },
            HTTP_STATUS.BAD_REQUEST,
        ],
        [
            "more than 32 KiB",
            report("a".repeat(OVER_BODY_CAP)),
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
        ],
    ])("refuses %s", async (_label, body, status) => {
        const post = await loadRoute();

        const response = await post(body);

        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(afterMock).not.toHaveBeenCalled();
    });
});

import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REQUEST_JSON_MAX_BYTES } from "@/(shared)/lib/parse-request-json";

vi.mock("@/env", () => ({ env: { CORS_ORIGIN: "https://example.com" } }));

const PAGE = "https://example.com/pt-br/invite?token=secret-token";
const NO_CONTENT = 204;
const LINE_CEILING = 50;
const DISTINCT_HOSTS = 60;

const legacy = (blocked: string) => ({
    "csp-report": {
        "document-uri": PAGE,
        referrer: "https://referrer.example.org",
        "blocked-uri": blocked,
        "effective-directive": "img-src",
        "script-sample": "secret-sample",
        "original-policy": "default-src 'self'",
        disposition: "report",
    },
});

const current = (blocked: string) => ({
    type: "csp-violation",
    url: PAGE,
    age: 12,
    user_agent: "secret-agent",
    body: {
        documentURL: PAGE,
        referrer: "https://referrer.example.org",
        blockedURL: blocked,
        effectiveDirective: "img-src",
        disposition: "enforce",
        sample: "secret-sample",
    },
});

let warn: ReturnType<typeof spyOnWarn>;

function spyOnWarn() {
    return vi.spyOn(console, "warn").mockImplementation(vi.fn());
}

const lines = () => warn.mock.calls.map((call: unknown[]) => String(call[0]));

async function loadRoute() {
    const { POST } = await import("@/app/(routes)/csp-reports/route");
    return (body: string) =>
        POST(
            new Request("http://localhost:3002/csp-reports", {
                method: "POST",
                headers: { "content-type": "application/csp-report" },
                body,
            })
        );
}

beforeEach(() => {
    vi.resetModules();
    warn = spyOnWarn();
});

afterEach(() => {
    warn.mockRestore();
});

describe("POST /csp-reports", () => {
    it.each([
        ["the report-uri format", legacy, "report"],
        ["a single Reporting API object", current, "enforce"],
        [
            "a Reporting API batch",
            (blocked: string) => [{ type: "deprecation" }, current(blocked)],
            "enforce",
        ],
    ])("writes one clean line for %s", async (_label, build, disposition) => {
        const post = await loadRoute();

        const response = await post(
            JSON.stringify(build("https://img.example.net/a.png?k=v"))
        );

        expect(response.status).toBe(NO_CONTENT);
        expect(lines()).toEqual([
            `[security] csp-violation directive=img-src blocked=https://img.example.net page=https://example.com/pt-br/invite disposition=${disposition}`,
        ]);
    });

    it.each(["[]", '[{"type":"deprecation"}]'])(
        "accepts %s without writing",
        async (body) => {
            const post = await loadRoute();

            expect((await post(body)).status).toBe(NO_CONTENT);
            expect(lines()).toEqual([]);
        }
    );

    it.each(["{}", '"x"', "null", "{broken", ""])(
        "answers 400 to %j",
        async (body) => {
            const post = await loadRoute();

            const response = await post(body);

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await response.json()).toEqual({
                error: { code: "VALIDATION_FAILED" },
            });
        }
    );

    it("keeps a forged line out of the log", async () => {
        const post = await loadRoute();

        await post(
            JSON.stringify(legacy("x\n[security] blocked reason=origin"))
        );

        expect(lines()).toEqual([
            "[security] csp-violation directive=img-src blocked=other page=https://example.com/pt-br/invite disposition=report",
        ]);
    });

    it("refuses an oversized body", async () => {
        const post = await loadRoute();

        const response = await post("x".repeat(REQUEST_JSON_MAX_BYTES + 1));

        expect(response.status).toBe(HTTP_STATUS.PAYLOAD_TOO_LARGE);
    });

    it("stops at 50 lines and announces the limit once", async () => {
        const post = await loadRoute();
        const batch = Array.from({ length: DISTINCT_HOSTS }, (_item, index) =>
            current(`https://host-${index}.example.net/a.png`)
        );

        await post(JSON.stringify(batch));
        await post(JSON.stringify(batch));

        expect(lines()).toHaveLength(LINE_CEILING + 1);
        expect(lines().at(-1)).toBe("[security] csp-violation-limit lines=50");
    });
});

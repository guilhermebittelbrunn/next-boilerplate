import { describe, expect, it, vi } from "vitest";

const { runRecoverPaymentEvents } = await import(
    "../scripts/recover-payment-events.mjs"
);

const SECRET = "cron-secret-value";
const API = "--api-url=https://api.example.com";

const data = (overrides: Record<string, unknown> = {}) => ({
    data: {
        enabled: true,
        since: "2026-11-29T00:00:00.000Z",
        recovered: 0,
        failed: 0,
        remaining: 0,
        truncated: false,
        mayPredateWindow: false,
        events: [],
        ...overrides,
    },
});

async function run(
    argv: string[],
    answer: () => Response | Promise<Response> = () => Response.json(data()),
    env: Record<string, string> = { CRON_SECRET: SECRET }
) {
    const lines: string[] = [];
    const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) => answer());
    const code = await runRecoverPaymentEvents({
        argv,
        env,
        fetch: fetchMock,
        print: (line: string) => lines.push(line),
    });
    const output = lines.join("\n");
    return { code, output, fetchMock };
}

describe("recover-payment-events", () => {
    it.each([
        [[]],
        [["--api-url=not-a-url"]],
        [["--api-url=http://api.example.com"]],
        [[API, "--force"]],
    ])("refuses %j before calling the API", async (argv) => {
        const { code, output, fetchMock } = await run(argv);

        expect(code).toBe(1);
        expect(output).toContain("Usage:");
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("refuses to run without CRON_SECRET", async () => {
        const { code, fetchMock } = await run([API], undefined, {});

        expect(code).toBe(1);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("only shows by default, and lists what is missing", async () => {
        const { code, output, fetchMock } = await run([API], () =>
            Response.json(
                data({
                    remaining: 1,
                    mayPredateWindow: true,
                    events: [
                        { id: "evt_1", type: "invoice.paid", created: "DATE" },
                    ],
                })
            )
        );

        expect(code).toBe(0);
        expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
            "https://api.example.com/cron/payment-events?dry-run=true"
        );
        expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
            headers: { authorization: `Bearer ${SECRET}` },
            redirect: "manual",
        });
        expect(output).toContain("DATE  invoice.paid  evt_1");
        expect(output).toContain("may have started before");
        expect(output).toContain("--apply");
        expect(output).not.toContain(SECRET);
    });

    it("says there is nothing to recover", async () => {
        const { output } = await run([API]);

        expect(output).toContain("Nothing to recover.");
        expect(output).not.toContain("Warning");
    });

    it.each([
        [0, 0],
        [1, 1],
    ])("with --apply and %s failure(s) exits %s", async (failed, expected) => {
        const { code, output, fetchMock } = await run(
            ["--apply", "--api-url=http://localhost:3002"],
            () => Response.json(data({ recovered: 2, failed, remaining: 3 }))
        );

        expect(code).toBe(expected);
        expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
            "http://localhost:3002/cron/payment-events"
        );
        expect(output).toContain(
            `Recovered: 2. Failed: ${failed}. Remaining: 3.`
        );
        expect(output).toContain("Run the command again");
    });

    it("warns when the list did not finish", async () => {
        const { code, output } = await run([API], () =>
            Response.json(data({ truncated: true }))
        );

        expect(code).toBe(0);
        expect(output).toContain("only the newest events were checked");
    });

    it("says billing is off", async () => {
        const { code, output } = await run([API], () =>
            Response.json({ data: { enabled: false } })
        );

        expect(code).toBe(0);
        expect(output).toContain("Billing is not configured");
    });

    it.each([
        [
            "401",
            () =>
                Response.json(
                    { error: { code: "CRON_UNAUTHORIZED" } },
                    { status: 401 }
                ),
            "differs",
        ],
        [
            "503",
            () =>
                Response.json(
                    { error: { code: "CRON_NOT_CONFIGURED" } },
                    { status: 503 }
                ),
            "redeploy",
        ],
        [
            "unavailable",
            () =>
                Response.json(
                    { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
                    { status: 503 }
                ),
            "Stripe did not answer",
        ],
        ["redirect", () => new Response(null, { status: 308 }), "redirect"],
        [
            "non JSON",
            () => new Response("<html>", { status: 404 }),
            "without JSON",
        ],
        [
            "no connection",
            () => Promise.reject(new TypeError(SECRET)),
            "Could not reach",
        ],
    ])("fails on %s", async (_case, answer, message) => {
        const { code, output } = await run([API], answer);

        expect(code).toBe(1);
        expect(output).not.toContain(SECRET);
        expect(output).toContain(message);
    });
});

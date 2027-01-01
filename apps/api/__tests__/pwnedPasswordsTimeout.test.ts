import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/env", () => ({ env: {} }));

const { isPwnedPassword } = await import("@/(shared)/lib/pwned-passwords");

const TIMEOUT_MS = 2000;
const TIMER_TOLERANCE_MS = 100;
const SLACK_MS = 1500;
const OK_STATUS = 200;

const realFetch = globalThis.fetch;
let server: Server;

beforeAll(async () => {
    // Sends the headers and part of the body, then never finishes.
    server = createServer((_req, res) => {
        res.writeHead(OK_STATUS, { "content-type": "text/plain" });
        res.write("0000000000000000000000000000000000A:1\r\n");
    });
    await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve)
    );
    const { port } = server.address() as AddressInfo;
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST", "");
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) =>
        realFetch(`http://127.0.0.1:${port}`, init)
    );
});

afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    server.closeAllConnections();
    server.close();
});

describe("isPwnedPassword with a service that never finishes answering", () => {
    it("gives up after two seconds and lets the password through", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(vi.fn());
        const startedAt = performance.now();

        expect(await isPwnedPassword("brand-new-secret", "req-1")).toBe(false);

        const elapsed = performance.now() - startedAt;
        expect(elapsed).toBeGreaterThanOrEqual(TIMEOUT_MS - TIMER_TOLERANCE_MS);
        expect(elapsed).toBeLessThan(TIMEOUT_MS + SLACK_MS);
        expect(warn).toHaveBeenCalledWith(
            "[auth] pwned-password-lookup-failed requestId=req-1 reason=TimeoutError"
        );
        warn.mockRestore();
    });
});

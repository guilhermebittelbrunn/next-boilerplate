// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

async function loadEnv(vars: Record<string, string | undefined>) {
    for (const [name, value] of Object.entries(vars)) {
        vi.stubEnv(name, value);
    }
    vi.resetModules();
    const { env } = await import("@/env");
    return env;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("app env and the email provider keys", () => {
    it.each([
        ["absent", undefined, undefined],
        ["empty, the way the example env ships them", "", ""],
        ["malformed", "not-a-resend-token", "not an address"],
    ])(
        "loads and ignores them when they are %s",
        async (_label, token, from) => {
            const env = await loadEnv({
                RESEND_TOKEN: token,
                RESEND_FROM: from,
            });

            expect("RESEND_TOKEN" in env).toBe(false);
            expect("RESEND_FROM" in env).toBe(false);
        }
    );
});

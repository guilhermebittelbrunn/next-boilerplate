import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const envMock = vi.hoisted(() => ({}) as { PWNED_PASSWORDS_ENABLED?: string });
vi.mock("@/env", () => ({ env: envMock }));

const { isPwnedPassword } = await import("@/(shared)/lib/pwned-passwords");

const PASSWORD = "brand-new-secret";
const HASH = createHash("sha1").update(PASSWORD).digest("hex").toUpperCase();
const SENT_CHARACTERS = 5;
const PREFIX = HASH.slice(0, SENT_CHARACTERS);
const SUFFIX = HASH.slice(SENT_CHARACTERS);
const OTHER_SUFFIX = "0".repeat(SUFFIX.length);

const SERVICE_UNAVAILABLE = 503;
const fetchMock = vi.fn();
const warnMock = vi.fn();

const answers = (body: string, status = 200) =>
    fetchMock.mockResolvedValue(new Response(body, { status }));

beforeEach(() => {
    envMock.PWNED_PASSWORDS_ENABLED = undefined;
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(warnMock);
    fetchMock.mockReset();
    warnMock.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("isPwnedPassword", () => {
    it("finds the password by its suffix, sending only five characters", async () => {
        answers(`${OTHER_SUFFIX}:3\r\n${SUFFIX}:42`);

        expect(await isPwnedPassword(PASSWORD, "req-1")).toBe(true);
        expect(fetchMock).toHaveBeenCalledWith(
            `https://api.pwnedpasswords.com/range/${PREFIX}`,
            expect.objectContaining({
                cache: "no-store",
                headers: expect.objectContaining({ "Add-Padding": "true" }),
            })
        );
    });

    it.each([
        ["a padding line", `${SUFFIX}:0`],
        ["no matching line", `${OTHER_SUFFIX}:3`],
    ])("accepts the password on %s", async (_case, body) => {
        answers(body);

        expect(await isPwnedPassword(PASSWORD, "req-1")).toBe(false);
    });

    it.each([
        ["an error status", () => answers("", SERVICE_UNAVAILABLE), "http-503"],
        [
            "a timeout",
            () =>
                fetchMock.mockRejectedValue(
                    new DOMException("slow", "TimeoutError")
                ),
            "TimeoutError",
        ],
        [
            "a network error",
            () => fetchMock.mockRejectedValue(new TypeError(PASSWORD)),
            "TypeError",
        ],
    ])("lets the password through on %s", async (_case, arrange, reason) => {
        arrange();

        expect(await isPwnedPassword(PASSWORD, "req-1")).toBe(false);
        expect(warnMock).toHaveBeenCalledWith(
            `[auth] pwned-password-lookup-failed requestId=req-1 reason=${reason}`
        );
    });

    it.each(["false", " FALSE "])(
        "calls nothing when set to %j",
        async (value) => {
            envMock.PWNED_PASSWORDS_ENABLED = value;

            expect(await isPwnedPassword(PASSWORD, null)).toBe(false);
            expect(fetchMock).not.toHaveBeenCalled();
        }
    );

    it("calls nothing against the Auth emulator", async () => {
        vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");

        expect(await isPwnedPassword(PASSWORD, null)).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("stays on when the variable is empty", async () => {
        envMock.PWNED_PASSWORDS_ENABLED = "";
        answers(`${SUFFIX}:1`);

        expect(await isPwnedPassword(PASSWORD, null)).toBe(true);
    });
});

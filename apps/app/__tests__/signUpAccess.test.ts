import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signUpAccessMock, logEventMock } = vi.hoisted(() => ({
    signUpAccessMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@repo/sdk/src/client/index", () => ({
    Client: class {
        authApi = { signUpAccess: signUpAccessMock };
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { readSignUpAccess } = await import("@/lib/server/signUpAccess");

const OPEN = { mode: "open", waitlist: false };

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3002");
});
afterEach(() => {
    vi.unstubAllEnvs();
});

describe("readSignUpAccess", () => {
    it("answers what the API says", async () => {
        signUpAccessMock.mockResolvedValue({ mode: "closed", waitlist: true });

        await expect(readSignUpAccess()).resolves.toEqual({
            mode: "closed",
            waitlist: true,
        });
        expect(logEventMock).not.toHaveBeenCalled();
    });

    it("falls back to the usual form when the API fails", async () => {
        signUpAccessMock.mockRejectedValue(new Error("timeout"));

        await expect(readSignUpAccess()).resolves.toEqual(OPEN);
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "sign-up-access-unavailable"
        );
    });

    it("does not call out without an API URL", async () => {
        vi.stubEnv("NEXT_PUBLIC_API_URL", "");

        await expect(readSignUpAccess()).resolves.toEqual(OPEN);
        expect(signUpAccessMock).not.toHaveBeenCalled();
    });
});

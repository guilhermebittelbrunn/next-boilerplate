import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterEach, describe, expect, it, vi } from "vitest";

const createUserMock = vi.hoisted(() => vi.fn());

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/email-verification-code-delivery", () => ({
    issueAndSendVerificationCode: vi.fn(),
}));
vi.mock("@/(shared)/lib/user-merge", () => ({
    createDefaultUserProfile: vi.fn(),
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ createUser: createUserMock }),
}));

vi.mock("@/(shared)/lib/signup-access", () => ({
    signupAccessMode: () => "open",
    signupRefusalFor: () => Promise.resolve(null),
}));

const { POST } = await import("@/app/(routes)/auth/sign-up/route");

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("POST /auth/sign-up with the leaked password service down", () => {
    it("still creates the account", async () => {
        vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
        const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
        vi.stubGlobal("fetch", fetchMock);
        createUserMock.mockResolvedValue({ uid: "new-uid-1" });

        const response = await POST(
            new Request("http://localhost:3002/auth/sign-up", {
                method: "POST",
                body: JSON.stringify({
                    email: "qa-pwned-down@example.com",
                    password: "brand-new-secret",
                }),
            })
        );

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(createUserMock).toHaveBeenCalledTimes(1);
    });
});

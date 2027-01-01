import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const envMock = vi.hoisted(() => ({}) as { PWNED_PASSWORDS_ENABLED?: string });
vi.mock("@/env", () => ({ env: envMock }));

const { refuseCompromisedPassword } = await import(
    "@/(shared)/lib/compromised-password"
);

const fetchMock = vi.fn();
const request = new Request("http://localhost:3002/auth/sign-up");

const answerOf = async (response: Response | null) => ({
    status: response?.status,
    body: await response?.json(),
});

const REFUSAL = {
    status: HTTP_STATUS.BAD_REQUEST,
    body: { error: { code: "AUTH_PASSWORD_COMPROMISED" } },
};

beforeEach(() => {
    envMock.PWNED_PASSWORDS_ENABLED = undefined;
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST", "");
    fetchMock.mockReset().mockResolvedValue(new Response(""));
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("refuseCompromisedPassword", () => {
    it("refuses a common password without asking the lookup service", async () => {
        expect(
            await answerOf(await refuseCompromisedPassword("12345678", request))
        ).toEqual(REFUSAL);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("keeps the local list on when the lookup is turned off", async () => {
        envMock.PWNED_PASSWORDS_ENABLED = "false";

        expect(
            await answerOf(await refuseCompromisedPassword("12345678", request))
        ).toEqual(REFUSAL);
        expect(
            await refuseCompromisedPassword("brand-new-secret", request)
        ).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

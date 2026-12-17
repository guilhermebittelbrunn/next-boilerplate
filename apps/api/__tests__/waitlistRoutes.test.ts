import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, joinMock, leaveMock, afterMock, deliverMock } = vi.hoisted(
    () => ({
        envMock: {} as Record<string, string | undefined>,
        joinMock: vi.fn(),
        leaveMock: vi.fn(),
        afterMock: vi.fn(),
        deliverMock: vi.fn(),
    })
);

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("next/server", () => ({
    after: (task: () => unknown) => afterMock(task),
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        join: (...args: unknown[]) => joinMock(...args),
        leaveByTokenHash: (...args: unknown[]) => leaveMock(...args),
    },
}));
vi.mock("@/(shared)/lib/waitlist", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/(shared)/lib/waitlist")>()),
    deliverWaitlistConfirmation: (...args: unknown[]) => deliverMock(...args),
}));
vi.mock("@repo/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@repo/email/templates/waitlist-confirmation", () => ({
    waitlistConfirmationEmail: { id: "waitlist-confirmation" },
}));

const { POST: join } = await import("@/app/(routes)/waitlist/route");
const { POST: leave } = await import("@/app/(routes)/waitlist/leave/route");
const { hashWaitlistToken, waitlistEntryId, WAITLIST_CONSENT_VERSION } =
    await import("@/(shared)/lib/waitlist");

const SHA256_HEX = /^[0-9a-f]{64}$/;

const VALID_BODY = {
    email: "qa-waitlist@example.com",
    consent: true,
    source: "home",
    locale: "es",
};

const post = (path: string, body: unknown) =>
    new Request(`http://localhost:3002${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
    });

async function errorCode(response: Response): Promise<string> {
    const payload = (await response.json()) as { error: { code: string } };
    return payload.error.code;
}

beforeEach(() => {
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "true";
    for (const mock of [joinMock, leaveMock, afterMock, deliverMock]) {
        mock.mockReset();
    }
    joinMock.mockResolvedValue("joined");
    leaveMock.mockResolvedValue(true);
});

describe("POST /waitlist", () => {
    it.each([undefined, "", "false"])(
        "answers 503 WAITLIST_UNAVAILABLE with the switch at %j and writes nothing",
        async (value) => {
            envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = value;

            const response = await join(post("/waitlist", VALID_BODY));

            expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
            expect(await errorCode(response)).toBe("WAITLIST_UNAVAILABLE");
            expect(joinMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        ["no consent", { ...VALID_BODY, consent: undefined }],
        ["consent false", { ...VALID_BODY, consent: false }],
        ["invalid email", { ...VALID_BODY, email: "nope" }],
    ])("refuses %s with 400 VALIDATION_FAILED", async (_label, body) => {
        const response = await join(post("/waitlist", body));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("VALIDATION_FAILED");
        expect(joinMock).not.toHaveBeenCalled();
    });

    it("refuses a body that is not JSON", async () => {
        const response = await join(post("/waitlist", "{"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("VALIDATION_FAILED");
    });

    it("stores the normalized address with the server's consent version, never the client's", async () => {
        await join(
            post("/waitlist", {
                ...VALID_BODY,
                email: "  QA-Waitlist@Example.com ",
                consentVersion: "forged",
            })
        );

        expect(joinMock).toHaveBeenCalledTimes(1);
        const stored = joinMock.mock.calls[0]?.[0] as Record<string, string>;
        expect(stored).toMatchObject({
            id: waitlistEntryId("qa-waitlist@example.com"),
            email: "qa-waitlist@example.com",
            locale: "es",
            source: "home",
            consentVersion: WAITLIST_CONSENT_VERSION,
        });
        expect(stored.tokenHash).toMatch(SHA256_HEX);
    });

    it("answers a new and a repeated address with the same status and body", async () => {
        joinMock.mockResolvedValueOnce("joined");
        const first = await join(post("/waitlist", VALID_BODY));
        joinMock.mockResolvedValueOnce("already-joined");
        const second = await join(post("/waitlist", VALID_BODY));

        expect(first.status).toBe(HTTP_STATUS.OK);
        expect(second.status).toBe(first.status);
        expect(await second.json()).toEqual(await first.json());
    });

    it("schedules the confirmation after the response, only for a new address", async () => {
        await join(post("/waitlist", VALID_BODY));
        expect(afterMock).toHaveBeenCalledTimes(1);
        expect(deliverMock).not.toHaveBeenCalled();

        await afterMock.mock.calls[0]?.[0]();
        const stored = joinMock.mock.calls[0]?.[0] as { tokenHash: string };
        const sent = deliverMock.mock.calls[0]?.[0] as {
            to: string;
            token: string;
            locale: string;
        };
        expect(sent.to).toBe("qa-waitlist@example.com");
        expect(sent.locale).toBe("es");
        expect(hashWaitlistToken(sent.token)).toBe(stored.tokenHash);

        afterMock.mockReset();
        joinMock.mockResolvedValue("already-joined");
        await join(post("/waitlist", VALID_BODY));
        expect(afterMock).not.toHaveBeenCalled();
    });

    it("answers a filled honeypot as a success without storing or sending", async () => {
        const response = await join(
            post("/waitlist", {
                ...VALID_BODY,
                website: "https://spam.example",
            })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { joined: true } });
        expect(joinMock).not.toHaveBeenCalled();
        expect(afterMock).not.toHaveBeenCalled();
    });
});

describe("POST /waitlist/leave", () => {
    it("removes the entry the token points to", async () => {
        const response = await leave(post("/waitlist/leave", { token: "tok" }));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { left: true } });
        expect(leaveMock).toHaveBeenCalledWith(hashWaitlistToken("tok"));
    });

    it("answers an unknown token the same way", async () => {
        leaveMock.mockResolvedValue(false);

        const response = await leave(post("/waitlist/leave", { token: "tok" }));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { left: true } });
    });

    it("refuses an empty token with 400", async () => {
        const response = await leave(post("/waitlist/leave", { token: "" }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("VALIDATION_FAILED");
        expect(leaveMock).not.toHaveBeenCalled();
    });

    it("still lets people leave with the waitlist switched off", async () => {
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "";

        const response = await leave(post("/waitlist/leave", { token: "tok" }));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(leaveMock).toHaveBeenCalledTimes(1);
    });
});

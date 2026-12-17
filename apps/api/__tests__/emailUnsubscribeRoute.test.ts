import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUserIdByTokenMock, findByIdMock, setReengagementEmailsMock } =
    vi.hoisted(() => ({
        findUserIdByTokenMock: vi.fn(),
        findByIdMock: vi.fn(),
        setReengagementEmailsMock: vi.fn(),
    }));

vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: {
        findUserIdByToken: (...args: unknown[]) =>
            findUserIdByTokenMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findById: (...args: unknown[]) => findByIdMock(...args),
        setReengagementEmails: (...args: unknown[]) =>
            setReengagementEmailsMock(...args),
    },
}));

const { POST } = await import(
    "@/app/(routes)/email-preferences/unsubscribe/route"
);

const TOKEN = "q3Zk-token";
const TOKEN_MAX = 128;

const post = (body: unknown) =>
    POST(
        new Request("http://localhost:3002/email-preferences/unsubscribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: typeof body === "string" ? body : JSON.stringify(body),
        })
    );

async function answerOf(response: Response) {
    return { status: response.status, body: await response.json() };
}

beforeEach(() => {
    vi.clearAllMocks();
    findUserIdByTokenMock.mockResolvedValue("profile-1");
    findByIdMock.mockResolvedValue({ id: "profile-1" });
    setReengagementEmailsMock.mockResolvedValue(undefined);
});

describe("POST /email-preferences/unsubscribe", () => {
    it("turns the reminders off for the owner of the token", async () => {
        expect(await answerOf(await post({ token: TOKEN }))).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { unsubscribed: true } },
        });
        expect(findUserIdByTokenMock).toHaveBeenCalledWith(TOKEN);
        expect(setReengagementEmailsMock).toHaveBeenCalledWith(
            "profile-1",
            false
        );
    });

    it("answers the same on a second click", async () => {
        await post({ token: TOKEN });
        const second = await post({ token: TOKEN });

        expect(second.status).toBe(HTTP_STATUS.OK);
    });

    it.each([
        ["an unknown token", null, null],
        ["the token of an erased account", "profile-1", null],
    ])(
        "answers 404 EMAIL_UNSUBSCRIBE_LINK_INVALID for %s",
        async (_case, userId, profile) => {
            findUserIdByTokenMock.mockResolvedValue(userId);
            findByIdMock.mockResolvedValue(profile);

            expect(await answerOf(await post({ token: TOKEN }))).toEqual({
                status: HTTP_STATUS.NOT_FOUND,
                body: { error: { code: "EMAIL_UNSUBSCRIBE_LINK_INVALID" } },
            });
            expect(setReengagementEmailsMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        ["an empty token", { token: "" }],
        ["no token", {}],
        ["an extra field", { token: TOKEN, userId: "someone-else" }],
        ["a token past the length limit", { token: "x".repeat(TOKEN_MAX + 1) }],
    ])("refuses %s with 400 VALIDATION_FAILED", async (_case, body) => {
        expect(await answerOf(await post(body))).toEqual({
            status: HTTP_STATUS.BAD_REQUEST,
            body: { error: { code: "VALIDATION_FAILED" } },
        });
        expect(findUserIdByTokenMock).not.toHaveBeenCalled();
    });

    it("refuses a body that is not JSON", async () => {
        expect((await post("{token:")).status).toBe(HTTP_STATUS.BAD_REQUEST);
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sendEmail: vi.fn() }));

vi.mock("@repo/email", () => ({
    sendEmail: mocks.sendEmail,
    isEmailEnabled: () => true,
    supportInbox: () => "support@example.com",
}));
vi.mock("@repo/email/templates/contact", () => ({
    contactEmail: { id: "contact" },
}));

const { sendFeedbackNotice } = await import("@/(shared)/lib/feedback-notice");

const feedback = {
    id: "f1",
    userId: "profile-1",
    type: "other",
    message: "hi",
    page: "/entities",
    locale: "en",
} as Parameters<typeof sendFeedbackNotice>[0]["feedback"];

const sent = () => mocks.sendEmail.mock.calls[0]?.[0];

beforeEach(() => mocks.sendEmail.mockReset());

describe("sendFeedbackNotice", () => {
    it("falls back to the address when the account has no name", async () => {
        await sendFeedbackNotice({
            feedback,
            sender: { email: "person@example.com" },
        });

        expect(sent().data).toMatchObject({
            name: "person@example.com",
            email: "person@example.com",
        });
    });

    it("identifies the person by profile id and sets no replyTo without an address", async () => {
        await sendFeedbackNotice({ feedback, sender: {} });

        expect(sent()).not.toHaveProperty("replyTo");
        expect(sent().data).toMatchObject({ name: "profile-1", email: "" });
    });
});

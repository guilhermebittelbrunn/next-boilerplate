import { describe, expect, it } from "vitest";
import { parseEmailEvent } from "@/(shared)/validation/email-event.schema";

const event = (type: string, data: Record<string, unknown> = {}) => ({
    type,
    created_at: "2026-12-28T12:00:00.000Z",
    data: { email_id: "msg-1", to: ["user@example.com"], ...data },
});

describe("parseEmailEvent", () => {
    it.each([
        ["email.bounced", "bounced", { bounce: { type: "Permanent" } }],
        ["email.bounced", "bounced", { bounce: { type: "permanent" } }],
        ["email.complained", "complained", {}],
        ["email.delivered", "delivered", {}],
        ["email.suppressed", "suppressed", {}],
    ])("applies %s as %s", (type, outcome, data) => {
        expect(parseEmailEvent(event(type, data))).toEqual({
            status: "apply",
            address: "user@example.com",
            change: {
                outcome,
                messageId: "msg-1",
                occurredAt: new Date("2026-12-28T12:00:00.000Z"),
            },
        });
    });

    it.each([
        ["a temporary bounce", { bounce: { type: "Transient" } }],
        ["an undetermined bounce", { bounce: { type: "Undetermined" } }],
        ["a bounce without details", {}],
        [
            "several recipients",
            {
                to: ["a@example.com", "b@example.com"],
                bounce: { type: "Permanent" },
            },
        ],
    ])("ignores %s", (_label, data) => {
        expect(parseEmailEvent(event("email.bounced", data))).toEqual({
            status: "ignored",
        });
    });

    it("ignores an untracked type without checking the rest", () => {
        expect(parseEmailEvent({ type: "email.opened" })).toEqual({
            status: "ignored",
        });
    });

    it.each([
        ["no type", {}],
        ["no data", { type: "email.delivered" }],
        ["no message id", event("email.delivered", { email_id: undefined })],
        ["a recipient as text", event("email.delivered", { to: "a@b.com" })],
        ["an invalid date", { ...event("email.delivered"), created_at: "x" }],
    ])("reports %s as malformed", (_label, input) => {
        expect(parseEmailEvent(input)).toEqual({ status: "malformed" });
    });
});

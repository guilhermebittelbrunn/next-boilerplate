import { describe, expect, it } from "vitest";
import {
    type EmailDeliveryChange,
    type EmailDeliveryState,
    emailDeliveryIssueId,
    nextEmailDeliveryState,
} from "@/(shared)/lib/email-delivery";

const YEAR = 2026;
const BEFORE_MARK = 9;
const MARKED_ON = 10;
const AFTER_MARK = 11;
const LIST_CAP = 20;

const at = (day: number) => new Date(Date.UTC(YEAR, 0, day));

const change = (
    outcome: EmailDeliveryChange["outcome"],
    day: number,
    messageId = "msg-1"
): EmailDeliveryChange => ({ outcome, messageId, occurredAt: at(day) });

const marked: EmailDeliveryState = {
    reason: "bounced",
    lastEventAt: at(MARKED_ON),
    failedMessageIds: ["msg-1"],
};

describe("nextEmailDeliveryState", () => {
    it.each(["bounced", "suppressed"] as const)(
        "marks a %s address and remembers the message",
        (outcome) => {
            expect(nextEmailDeliveryState(null, change(outcome, 1))).toEqual({
                reason: outcome,
                lastEventAt: at(1),
                failedMessageIds: ["msg-1"],
            });
        }
    );

    it("marks a complaint without counting the message as failed", () => {
        expect(
            nextEmailDeliveryState(null, change("complained", 1))
        ).toMatchObject({ reason: "complained", failedMessageIds: [] });
    });

    it("changes nothing on a repeated event", () => {
        expect(
            nextEmailDeliveryState(marked, change("bounced", MARKED_ON))
        ).toBeNull();
    });

    it("changes nothing on a delivery to an address never marked", () => {
        expect(nextEmailDeliveryState(null, change("delivered", 1))).toBeNull();
    });

    it("keeps the newer mark when an older delivery arrives late", () => {
        expect(
            nextEmailDeliveryState(
                marked,
                change("delivered", BEFORE_MARK, "msg-2")
            )
        ).toBeNull();
    });

    it("clears the mark on a newer delivery, keeping the failed messages", () => {
        expect(
            nextEmailDeliveryState(
                marked,
                change("delivered", AFTER_MARK, "msg-2")
            )
        ).toEqual({
            reason: null,
            lastEventAt: at(AFTER_MARK),
            failedMessageIds: ["msg-1"],
        });
    });

    it("records an older failure without bringing the mark back", () => {
        const cleared = { ...marked, reason: null };

        expect(
            nextEmailDeliveryState(
                cleared,
                change("bounced", BEFORE_MARK, "msg-0")
            )
        ).toEqual({
            reason: null,
            lastEventAt: at(MARKED_ON),
            failedMessageIds: ["msg-1", "msg-0"],
        });
    });

    it("keeps the twenty latest failed messages", () => {
        const full = {
            ...marked,
            failedMessageIds: Array.from(
                { length: LIST_CAP },
                (_, i) => `old-${i}`
            ),
        };

        const next = nextEmailDeliveryState(
            full,
            change("bounced", AFTER_MARK, "new")
        );

        expect(next?.failedMessageIds).toHaveLength(LIST_CAP);
        expect(next?.failedMessageIds[0]).toBe("old-1");
        expect(next?.failedMessageIds.at(-1)).toBe("new");
    });
});

describe("emailDeliveryIssueId", () => {
    it("ignores case and surrounding spaces and hides the address", () => {
        const id = emailDeliveryIssueId("user@example.com");

        expect(emailDeliveryIssueId("  USER@Example.com ")).toBe(id);
        expect(id).not.toContain("user");
    });
});

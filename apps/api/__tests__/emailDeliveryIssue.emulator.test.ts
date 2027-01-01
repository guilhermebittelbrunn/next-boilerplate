import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { default: db } = await import("@/(shared)/infra/database");
const { emailDeliveryIssueId } = await import("@/(shared)/lib/email-delivery");
const { emailDeliveryIssueRepository } = await import(
    "@/(shared)/repositories/email-delivery-issue.repository"
);

const run = randomUUID();
const addressFor = (label: string) =>
    `emu-delivery-${label}-${run}@example.com`;
const ADDRESSES = ["repeat", "order", "purge", "lapsed", "race"].map(
    addressFor
);
const RETENTION_DAYS = 365;
const MS_PER_DAY = 86_400_000;
const RETENTION_MS = RETENTION_DAYS * MS_PER_DAY;

const refOf = (address: string) =>
    db.collection("emailDeliveryIssue").doc(emailDeliveryIssueId(address));
const read = async (address: string) => (await refOf(address).get()).data();

const apply = (
    address: string,
    outcome: "bounced" | "complained" | "delivered",
    messageId: string,
    occurredAt: string
) =>
    emailDeliveryIssueRepository.apply(address, {
        outcome,
        messageId,
        occurredAt: new Date(occurredAt),
    });

const NOON = "2026-12-28T12:00:00.000Z";
const BEFORE = "2026-12-28T11:00:00.000Z";
const AFTER = "2026-12-28T13:00:00.000Z";

afterAll(async () => {
    await Promise.all(ADDRESSES.map((address) => refOf(address).delete()));
});

describe("email delivery issues against the Firestore emulator", () => {
    it("stores no address and writes nothing on a repeated event", async () => {
        const address = addressFor("repeat");
        await apply(address, "bounced", "msg-1", NOON);
        const first = await refOf(address).get();

        await apply(address, "bounced", "msg-1", NOON);
        const second = await refOf(address).get();

        expect(second.updateTime?.isEqual(first.updateTime as never)).toBe(
            true
        );
        expect(second.data()?.failedMessageIds).toEqual(["msg-1"]);
        expect(JSON.stringify([second.id, second.data()])).not.toContain("@");
        const lifetime =
            second.data()?.expiresAt.toMillis() -
            second.data()?.createdAt.toMillis();
        expect(lifetime).toBe(RETENTION_MS);
    });

    it("keeps the newest outcome and the creation date across events", async () => {
        const address = addressFor("order");
        await apply(address, "complained", "msg-1", NOON);
        const created = (await read(address))?.createdAt.toMillis();

        await apply(address, "delivered", "msg-2", BEFORE);
        expect((await read(address))?.reason).toBe("complained");

        await apply(address, "delivered", "msg-3", AFTER);
        const stored = await read(address);
        expect(stored?.reason).toBeNull();
        expect(stored?.lastEventAt.toDate().toISOString()).toBe(AFTER);
        expect(stored?.createdAt.toMillis()).toBe(created);
    });

    it("does not lose a failed message when two events race", async () => {
        const address = addressFor("race");

        await Promise.all([
            apply(address, "bounced", "msg-1", NOON),
            apply(address, "bounced", "msg-2", AFTER),
        ]);

        const stored = await read(address);
        expect(stored?.failedMessageIds.sort()).toEqual(["msg-1", "msg-2"]);
    });

    it("purges by the address the event was recorded for", async () => {
        const address = addressFor("purge");
        await apply(address, "bounced", "msg-1", NOON);

        await emailDeliveryIssueRepository.purgeByEmail(
            ` ${address.toUpperCase()} `
        );
        await emailDeliveryIssueRepository.purgeByEmail(address);

        expect((await refOf(address).get()).exists).toBe(false);
    });

    it("treats a document past its expiry as absent", async () => {
        const address = addressFor("lapsed");
        await apply(address, "bounced", "msg-1", NOON);
        expect(
            (await emailDeliveryIssueRepository.findByEmails([address])).size
        ).toBe(1);

        await refOf(address).update({ expiresAt: new Date(Date.now() - 1) });

        expect(
            (await emailDeliveryIssueRepository.findByEmails([address])).size
        ).toBe(0);
    });
});

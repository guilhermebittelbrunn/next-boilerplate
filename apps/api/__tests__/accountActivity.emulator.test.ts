import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { auditEventRepository } = await import(
    "@/(shared)/repositories/audit-event.repository"
);
const { PaginationCursorError } = await import(
    "@/(shared)/repositories/base.repository"
);
const { decodeActivityCursor, encodeActivityCursor, toAccountActivityItem } =
    await import("@/(shared)/lib/account-activity");

const RUN_ID = randomUUID();
const SUBJECT = `emu-activity-subject-${RUN_ID}`;
const STRANGER = `emu-activity-stranger-${RUN_ID}`;
const PAGE_SIZE = 20;
const MAX_PAGES = 10;
const SPREAD_EVENTS = 18;
const SPREAD_STEP_MS = 1000;
const TIED_EVENTS = 6;
const OWN_EVENTS = SPREAD_EVENTS + TIED_EVENTS;
const BASE_MS = Date.parse("2026-05-06T07:08:09.123Z");
const OLDER_THAN_TIES = 3;
const SHARED_INSTANT = new Date(
    BASE_MS + SPREAD_STEP_MS * OLDER_THAN_TIES - SPREAD_STEP_MS / 2
);

const auditEvents = () => getFirestoreAdmin().collection("auditEvent");
const seededIds: string[] = [];

async function seedEvent(
    id: string,
    involved: string[],
    createdAt: Date | Timestamp
) {
    seededIds.push(id);
    await auditEvents()
        .doc(id)
        .set({
            action: "account.session.revoke",
            level: "sensitive",
            actorUserId: involved[0],
            actorUid: `uid-${involved[0]}`,
            actorLabel: null,
            onBehalfOfUserId: null,
            targetType: "user",
            targetUserId: involved[0],
            targetLabel: null,
            changedFields: [],
            involvedUserIds: involved,
            requestId: null,
            windowEndsAt: null,
            createdAt,
            updatedAt: createdAt,
            deletedAt: null,
        });
}

async function readAllPages() {
    const pages: string[][] = [];
    let anchor: ReturnType<typeof decodeActivityCursor> = null;
    for (let guard = 0; guard < MAX_PAGES; guard++) {
        const page = await auditEventRepository.listPageForInvolvedUser(
            SUBJECT,
            { limit: PAGE_SIZE, anchor }
        );
        const items = page.items.map((event) =>
            toAccountActivityItem(event, SUBJECT)
        );
        pages.push(page.items.map((event) => event.id));
        const last = items.at(-1);
        if (!(page.nextCursorId && last)) {
            return pages;
        }
        anchor = decodeActivityCursor(encodeActivityCursor(last));
    }
    throw new Error("pagination did not end");
}

afterAll(async () => {
    await Promise.all(seededIds.map((id) => auditEvents().doc(id).delete()));
});

describe("auditEventRepository.listPageForInvolvedUser against the Firestore emulator", () => {
    it("walks every page without skipping or repeating events, including several stamped in the same millisecond", async () => {
        const spread = Array.from({ length: SPREAD_EVENTS }, (_, index) =>
            seedEvent(
                `emu-activity-${RUN_ID}-spread-${String(index).padStart(2, "0")}`,
                [SUBJECT],
                new Date(BASE_MS + index * SPREAD_STEP_MS)
            )
        );
        const sameInstant = Array.from({ length: TIED_EVENTS }, (_, index) =>
            seedEvent(
                `imp_emu-admin-${RUN_ID}_${SUBJECT}_${index}`,
                [SUBJECT, `emu-admin-${RUN_ID}`],
                index % 2 === 0
                    ? Timestamp.fromDate(SHARED_INSTANT)
                    : SHARED_INSTANT
            )
        );
        const foreign = seedEvent(
            `emu-activity-${RUN_ID}-foreign`,
            [STRANGER],
            SHARED_INSTANT
        );
        await Promise.all([...spread, ...sameInstant, foreign]);

        const expected = (
            await auditEvents()
                .where("involvedUserIds", "array-contains", SUBJECT)
                .get()
        ).docs
            .map((docSnap) => ({
                id: docSnap.id,
                at: (docSnap.get("createdAt") as Timestamp).toMillis(),
            }))
            .sort((a, b) =>
                a.at === b.at ? (a.id < b.id ? 1 : -1) : b.at - a.at
            )
            .map((row) => row.id);

        const pages = await readAllPages();

        expect(expected).toHaveLength(OWN_EVENTS);
        expect(pages.map((page) => page.length)).toEqual([
            PAGE_SIZE,
            OWN_EVENTS - PAGE_SIZE,
        ]);
        expect(pages.flat()).toEqual(expected);
        const tiedIn = (page: string[]) =>
            page.filter((id) => id.startsWith("imp_")).length;
        expect(tiedIn(pages[0])).toBeGreaterThan(0);
        expect(tiedIn(pages[1])).toBeGreaterThan(0);
        expect(pages.flat()).not.toContain(`emu-activity-${RUN_ID}-foreign`);
    });

    it("anchors a cursor on the exact event it names when several share its millisecond", async () => {
        const order = (await readAllPages()).flat();
        const all = (
            await auditEventRepository.listPageForInvolvedUser(SUBJECT, {
                limit: order.length,
                anchor: null,
            })
        ).items;
        const tied = all.filter(
            (event) => event.createdAt === SHARED_INSTANT.toISOString()
        );
        expect(tied).toHaveLength(TIED_EVENTS);

        for (const event of tied) {
            const next = await auditEventRepository.listPageForInvolvedUser(
                SUBJECT,
                {
                    limit: 1,
                    anchor: decodeActivityCursor(
                        encodeActivityCursor(
                            toAccountActivityItem(event, SUBJECT)
                        )
                    ),
                }
            );
            expect(next.items[0]?.id).toBe(order[order.indexOf(event.id) + 1]);
        }
    });

    it("refuses a cursor that names another person's event at the same instant", async () => {
        const foreignItem = toAccountActivityItem(
            {
                id: `emu-activity-${RUN_ID}-foreign`,
                createdAt: SHARED_INSTANT.toISOString(),
                actorUserId: STRANGER,
            } as Parameters<typeof toAccountActivityItem>[0],
            SUBJECT
        );

        await expect(
            auditEventRepository.listPageForInvolvedUser(SUBJECT, {
                limit: PAGE_SIZE,
                anchor: decodeActivityCursor(encodeActivityCursor(foreignItem)),
            })
        ).rejects.toBeInstanceOf(PaginationCursorError);
    });
});

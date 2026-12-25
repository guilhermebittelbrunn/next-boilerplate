import { describe, expect, it } from "vitest";
import {
    appendDismissedAnnouncement,
    parseDismissedAnnouncements,
} from "@/shared/lib/dismissedAnnouncements";

const LIMIT = 10;
const HEX = 16;
const KEY_LENGTH = 16;
const CLOSED = LIMIT + 2;
const keyOf = (index: number) => index.toString(HEX).padStart(KEY_LENGTH, "0");

const appendAll = (count: number) =>
    Array.from({ length: count }, (_, index) => keyOf(index)).reduce(
        appendDismissedAnnouncement,
        ""
    );

describe("dismissed announcements cookie", () => {
    it("keeps the ten latest keys", () => {
        const keys = parseDismissedAnnouncements(appendAll(CLOSED));

        expect(keys).toHaveLength(LIMIT);
        expect(keys[0]).toBe(keyOf(CLOSED - LIMIT));
        expect(keys.at(-1)).toBe(keyOf(CLOSED - 1));
    });

    it("does not repeat a key", () => {
        const value = appendDismissedAnnouncement(appendAll(2), keyOf(0));

        expect(value).toBe(`${keyOf(1)}.${keyOf(0)}`);
    });

    it.each([undefined, null, "", "lixo;x=1", "ABCDEF0123456789"])(
        "drops the corrupted value %j",
        (value) => {
            expect(parseDismissedAnnouncements(value)).toEqual([]);
        }
    );
});

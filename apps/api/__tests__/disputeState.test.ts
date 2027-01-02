import { describe, expect, it } from "vitest";
import {
    decideDisputeWrite,
    disputedStatusOf,
    disputePhaseOf,
    dueNoticeOf,
    type StoredDispute,
} from "@/(shared)/lib/dispute-state";

const AT = new Date("2026-12-01T10:00:00.000Z");
const LATER = new Date("2026-12-02T10:00:00.000Z");

const stored = (
    status: string,
    noticedAs: StoredDispute["noticedAs"] = null
): StoredDispute => ({ status, eventAt: AT, noticedAs });

describe("disputePhaseOf", () => {
    it.each([
        ["warning_needs_response", "inquiry"],
        ["warning_under_review", "inquiry"],
        ["needs_response", "open"],
        ["under_review", "open"],
        ["appeal_needs_response", "open"],
        ["something_new", "open"],
        ["lost", "lost"],
        ["won", "settled"],
        ["warning_closed", "settled"],
        ["prevented", "settled"],
    ])("%s é %s", (status, phase) => {
        expect(disputePhaseOf(status)).toBe(phase);
    });
});

describe("decideDisputeWrite", () => {
    const next = (status: string, eventAt = AT) => ({ status, eventAt });

    it("segue o relógio do evento", () => {
        expect(decideDisputeWrite(undefined, next("lost"))).toBe("apply");
        expect(
            decideDisputeWrite(stored("lost"), next("needs_response", LATER))
        ).toBe("apply");
        expect(
            decideDisputeWrite(
                { ...stored("needs_response"), eventAt: LATER },
                next("lost")
            )
        ).toBe("skip");
    });

    it("no mesmo segundo, um status final não volta atrás", () => {
        expect(decideDisputeWrite(stored("won"), next("needs_response"))).toBe(
            "skip"
        );
        expect(decideDisputeWrite(stored("needs_response"), next("won"))).toBe(
            "apply"
        );
    });

    it("a reentrega idêntica aplica de novo, para o aviso que falhou sair", () => {
        for (const status of ["needs_response", "lost"]) {
            expect(decideDisputeWrite(stored(status), next(status))).toBe(
                "apply"
            );
        }
    });
});

describe("disputedStatusOf", () => {
    it.each([
        [[], "paid"],
        [["won"], "paid"],
        [["warning_needs_response"], "paid"],
        [["won", "needs_response"], "disputed"],
        [["needs_response", "lost"], "refunded"],
    ] as const)("%j → %s", (statuses, expected) => {
        const disputes = Object.fromEntries(
            statuses.map((status, index) => [`dp_${index}`, stored(status)])
        );
        expect(disputedStatusOf(disputes)).toBe(expected);
    });
});

describe("dueNoticeOf", () => {
    it.each([
        ["warning_needs_response", null, "inquiry"],
        ["warning_under_review", "inquiry", null],
        ["needs_response", "inquiry", "dispute"],
        ["under_review", "dispute", null],
        ["lost", null, "dispute"],
        ["lost", "dispute", null],
        ["won", null, null],
        ["warning_closed", "inquiry", null],
    ] as const)("%s já avisado como %s → %s", (status, noticedAs, expected) => {
        expect(dueNoticeOf(stored(status, noticedAs))).toBe(expected);
    });
});

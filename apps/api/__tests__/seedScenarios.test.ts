import { describe, expect, it } from "vitest";
import {
    buildScenarioDocuments,
    SCENARIO_ACCOUNTS,
    seedNotices,
} from "../scripts/seedScenarios.mjs";

const profileIds = Object.fromEntries(
    SCENARIO_ACCOUNTS.map(({ key }) => [key, `profile-${key}`])
);

const build = (now: string) =>
    buildScenarioDocuments({ now: new Date(now), profileIds });

const YEAR_MONTH_LENGTH = "2026-06".length;
const EXPECTED_BALANCE = 85;

const monthOf = (value: unknown) =>
    (value as Date).toISOString().slice(0, YEAR_MONTH_LENGTH);

const find = (documents: ReturnType<typeof build>, id: string) => {
    const document = documents.find((candidate) => candidate.id === id);
    if (!document) {
        throw new Error(`missing ${id}`);
    }
    return document.data;
};

const LEDGER = [
    "purchase_cs_seed_pack_50",
    "refund_cs_seed_pack_50",
    "purchase_cs_seed_pack_100",
    "seed_debit_create",
    "seed_debit_import",
];

describe("buildScenarioDocuments", () => {
    it("keeps every ledger line consistent with the stored balance", () => {
        const documents = build("2026-06-15T12:00:00.000Z");

        let balance = 0;
        for (const id of LEDGER) {
            const entry = find(documents, id);
            balance += entry.amount as number;
            expect(entry.balanceAfter).toBe(balance);
        }
        expect(
            documents.filter((d) => d.collection === "creditEntry")
        ).toHaveLength(LEDGER.length);
        expect(
            documents.find((d) => d.collection === "creditBalance")?.data
                .balance
        ).toBe(balance);
        expect(balance).toBe(EXPECTED_BALANCE);
    });

    it.each([
        ["2026-06-01T00:00:00.000Z", "2026-06", "2026-05"],
        ["2026-06-01T09:30:00.000Z", "2026-06", "2026-05"],
        ["2026-07-31T23:59:59.999Z", "2026-07", "2026-06"],
        ["2027-01-01T00:00:00.000Z", "2027-01", "2026-12"],
    ])("fills the month of %s and the one before", (now, current, previous) => {
        const documents = build(now);

        expect(monthOf(find(documents, "in_seed_active_2").paidAt)).toBe(
            current
        );
        expect(monthOf(find(documents, "sub_seed_trial").activatedAt)).toBe(
            current
        );
        for (const slug of ["active", "past_due", "canceled"]) {
            expect(
                monthOf(find(documents, `sub_seed_${slug}`).activatedAt)
            ).toBe(previous);
        }
        const times = LEDGER.map((id) =>
            (find(documents, id).createdAt as Date).getTime()
        );
        expect(times).toEqual([...times].sort((a, b) => a - b));
        expect(times.at(-1)).toBeLessThanOrEqual(new Date(now).getTime());
    });

    it("never writes two documents over each other, except to add profile fields", () => {
        const keys = build("2026-06-15T12:00:00.000Z")
            .filter((d) => d.collection !== "user")
            .map((d) => `${d.collection}/${d.id}`);

        expect(new Set(keys).size).toBe(keys.length);
    });
});

describe("seedNotices", () => {
    const allOn = {
        STRIPE_SECRET_KEY: "sk_test_x",
        STRIPE_WEBHOOK_SECRET: "whsec_x",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: "true",
    };

    it("says nothing when billing and members are on", () => {
        expect(seedNotices(allOn)).toEqual([]);
    });

    it.each([
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        "NEXT_PUBLIC_APP_URL",
    ])("reports billing off when %s is empty", (name) => {
        const notices = seedNotices({ ...allOn, [name]: "" });

        expect(notices).toHaveLength(1);
        expect(notices[0]).toContain("Billing is off");
    });

    it("replaces the billing notice in simple mode", () => {
        const notices = seedNotices({
            ...allOn,
            STRIPE_SECRET_KEY: "",
            NEXT_PUBLIC_PRODUCT_MODE: "simple",
        });

        expect(notices).toHaveLength(1);
        expect(notices[0]).toContain('"simple"');
    });

    it("reports members off", () => {
        const notices = seedNotices({
            ...allOn,
            NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: "",
        });

        expect(notices).toHaveLength(1);
        expect(notices[0]).toContain("Team members are off");
    });
});

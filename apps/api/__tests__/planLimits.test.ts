import type { PlanAccessDTO } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { isBillingEnabledMock, envMock } = vi.hoisted(() => ({
    isBillingEnabledMock: vi.fn(),
    envMock: { ENTITY_FREE_LIMIT: undefined as string | undefined },
}));

vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => isBillingEnabledMock(),
}));
vi.mock("@/env", () => ({ env: envMock }));

const { planLimitFor, planLimits, resolvePlanLimit } = await import(
    "@/(shared)/lib/plan-limits"
);

const FREE_LIMIT = 3;
const FREE = { enforced: true, subscribed: false, features: [] };
const SUBSCRIBED = { enforced: true, subscribed: true, features: [] };
const LIMITS = {
    free: 3,
    subscribed: 20,
    features: { "pro-records": 100, "unlimited-records": null },
};

beforeEach(() => {
    isBillingEnabledMock.mockReset();
    isBillingEnabledMock.mockReturnValue(true);
    envMock.ENTITY_FREE_LIMIT = undefined;
});

describe("planLimitFor", () => {
    it.each<{
        name: string;
        access: PlanAccessDTO;
        limits: Parameters<typeof planLimitFor>[1];
        expected: number | null;
    }>([
        {
            name: "a resource without declared limits is unlimited",
            access: FREE,
            limits: undefined,
            expected: null,
        },
        {
            name: "billing off enforces nothing",
            access: { ...FREE, enforced: false },
            limits: LIMITS,
            expected: null,
        },
        {
            name: "the free tier applies without a subscription",
            access: FREE,
            limits: LIMITS,
            expected: 3,
        },
        {
            name: "a live subscription gets the subscribed tier",
            access: SUBSCRIBED,
            limits: LIMITS,
            expected: 20,
        },
        {
            name: "a subscribed tier of null is unlimited",
            access: SUBSCRIBED,
            limits: { free: 3, subscribed: null },
            expected: null,
        },
        {
            name: "a subscription stays on the free tier when no subscribed tier is declared",
            access: SUBSCRIBED,
            limits: { free: 3 },
            expected: 3,
        },
        {
            name: "a feature on a live subscription takes the largest tier",
            access: { ...SUBSCRIBED, features: ["pro-records"] },
            limits: LIMITS,
            expected: 100,
        },
        {
            name: "a feature without a live subscription does not count",
            access: { ...FREE, features: ["pro-records"] },
            limits: LIMITS,
            expected: 3,
        },
        {
            name: "a feature bought once counts without a subscription",
            access: { ...FREE, purchasedFeatures: ["pro-records"] },
            limits: LIMITS,
            expected: 100,
        },
        {
            name: "a feature declared as null is unlimited",
            access: { ...SUBSCRIBED, features: ["unlimited-records"] },
            limits: LIMITS,
            expected: null,
        },
        {
            name: "a free tier of zero is a real limit",
            access: FREE,
            limits: { free: 0, subscribed: null },
            expected: 0,
        },
    ])("$name", ({ access, limits, expected }) => {
        expect(planLimitFor(access, limits)).toBe(expected);
    });
});

describe("planLimits and resolvePlanLimit", () => {
    it("declares nothing when ENTITY_FREE_LIMIT is absent", () => {
        expect(planLimits()).toEqual({});
        expect(resolvePlanLimit({}, "entity")).toBeNull();
    });

    it("caps the free tier and lifts the cap for a live subscription", () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);

        expect(resolvePlanLimit({}, "entity")).toBe(FREE_LIMIT);
        expect(
            resolvePlanLimit({ subscription: { status: "active" } }, "entity")
        ).toBeNull();
    });

    it("enforces nothing while billing is off, even with the variable set", () => {
        envMock.ENTITY_FREE_LIMIT = "3";
        isBillingEnabledMock.mockReturnValue(false);

        expect(resolvePlanLimit({}, "entity")).toBeNull();
    });
});

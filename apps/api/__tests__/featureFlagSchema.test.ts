import { FEATURE_FLAG_ACCOUNTS_MAX } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import { parseUpdateFeatureFlag } from "@/(shared)/validation/feature-flag.schema";

const ids = (count: number) =>
    Array.from({ length: count }, (_, index) => `id_${index}`);

const selected = (organizationIds: string[], addUserIds: string[]) => ({
    mode: "selected",
    organizationIds,
    addUserIds,
});

describe("parseUpdateFeatureFlag", () => {
    it.each([
        { mode: "off" },
        { mode: "on" },
        selected(["org_a"], []),
        selected([], ["profile_a"]),
        selected(ids(FEATURE_FLAG_ACCOUNTS_MAX), []),
    ])("accepts %j", (body) => {
        expect(parseUpdateFeatureFlag(body).ok).toBe(true);
    });

    it.each([
        ["an unknown mode", { mode: "percentage" }],
        ["accounts outside the selected mode", { mode: "on", addUserIds: [] }],
        ["an unknown field", { ...selected(["a"], []), extra: 1 }],
        ["a missing list", { mode: "selected", organizationIds: ["a"] }],
        ["no account at all", selected([], [])],
        ["an empty id", selected([""], [])],
        ["too many accounts", selected(ids(FEATURE_FLAG_ACCOUNTS_MAX), ["x"])],
    ])("refuses %s", (_name, body) => {
        expect(parseUpdateFeatureFlag(body).ok).toBe(false);
    });
});

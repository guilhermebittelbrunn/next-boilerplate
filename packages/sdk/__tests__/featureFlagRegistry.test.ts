import { describe, expect, it } from "vitest";
import {
    FEATURE_FLAG_KEYS,
    FEATURE_FLAGS,
    isFeatureFlagKey,
} from "../src/types/feature-flag";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe("feature flag registry", () => {
    it("gives every key a real review date", () => {
        for (const key of FEATURE_FLAG_KEYS) {
            const { reviewBy } = FEATURE_FLAGS[key];

            expect(reviewBy, key).toMatch(ISO_DATE);
            expect(
                new Date(`${reviewBy}T00:00:00Z`).toISOString().slice(0, 10),
                key
            ).toBe(reviewBy);
        }
    });

    it("refuses names that only exist on Object.prototype", () => {
        expect(isFeatureFlagKey("toString")).toBe(false);
        expect(isFeatureFlagKey("__proto__")).toBe(false);
        expect(isFeatureFlagKey("playgroundExample")).toBe(true);
    });
});

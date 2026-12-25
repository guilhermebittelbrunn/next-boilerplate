import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { featureFlagMapper } from "@/(shared)/mappers/feature-flag.mapper";

const SAVED_AT = new Date("2026-12-01T10:00:00.000Z");

describe("featureFlagMapper", () => {
    it("reads a stored flag with the instant in ISO", () => {
        expect(
            featureFlagMapper.toDTO({
                id: "playgroundExample",
                mode: "selected",
                organizationIds: ["org_a"],
                updatedAt: Timestamp.fromDate(SAVED_AT),
            })
        ).toEqual({
            id: "playgroundExample",
            mode: "selected",
            organizationIds: ["org_a"],
            updatedAt: SAVED_AT.toISOString(),
        });
    });

    it("reads an unknown mode as never saved and drops ids that are not text", () => {
        const record = featureFlagMapper.toDTO({
            id: "playgroundExample",
            mode: "percentage",
            organizationIds: ["org_a", null, {}],
        });

        expect(record.mode).toBeNull();
        expect(record.organizationIds).toEqual(["org_a"]);
        expect(record.updatedAt).toBeNull();
    });
});

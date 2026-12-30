import type { FeatureFlagKey } from "./registry";

export const FEATURE_FLAG_MODES = ["off", "on", "selected"] as const;
export type FeatureFlagMode = (typeof FEATURE_FLAG_MODES)[number];

export const FEATURE_FLAG_ACCOUNTS_MAX = 100;

export type FeatureFlagDecisionsDTO = Record<FeatureFlagKey, boolean>;

export type FeatureFlagOrganizationDTO = {
    id: string;
    /** `null` when the owner's profile is archived. */
    ownerLabel: string | null;
};

export type FeatureFlagDTO = {
    key: FeatureFlagKey;
    mode: FeatureFlagMode;
    organizations: FeatureFlagOrganizationDTO[];
    defaultEnabled: boolean;
    reviewBy: string;
    /** `null` when never saved: `mode` then comes from the default in the code. */
    updatedAt: string | null;
};

export type UpdateFeatureFlagRequest =
    | { mode: "off" | "on" }
    | { mode: "selected"; organizationIds: string[]; addUserIds: string[] };

export type FeatureFlagExampleDTO = { available: true };

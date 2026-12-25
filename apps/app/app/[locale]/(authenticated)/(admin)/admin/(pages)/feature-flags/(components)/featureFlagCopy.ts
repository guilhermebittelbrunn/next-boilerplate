import type { FeatureFlagKey } from "@repo/sdk/src/types";

/**
 * Typed here because the translation package cannot import the SDK: a key declared
 * without a name and a description fails the typecheck where this type is assigned.
 */
export type FeatureFlagCopy = Record<
    FeatureFlagKey,
    { name: string; description: string }
>;

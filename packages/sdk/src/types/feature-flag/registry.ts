export type FeatureFlagDefinition = {
    defaultEnabled: boolean;
    /** YYYY-MM-DD */
    reviewBy: string;
};

export const FEATURE_FLAGS = {
    playgroundExample: { defaultEnabled: false, reviewBy: "2027-06-30" },
} as const satisfies Record<string, FeatureFlagDefinition>;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export const FEATURE_FLAG_KEYS = Object.keys(FEATURE_FLAGS) as FeatureFlagKey[];

export const isFeatureFlagKey = (value: string): value is FeatureFlagKey =>
    Object.hasOwn(FEATURE_FLAGS, value);

export const defaultFeatureDecision = (key: FeatureFlagKey): boolean =>
    FEATURE_FLAGS[key].defaultEnabled;

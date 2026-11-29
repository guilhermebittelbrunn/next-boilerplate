export const GOOGLE_PROVIDER_ID = "google.com";
export const GITHUB_PROVIDER_ID = "github.com";
export const MICROSOFT_PROVIDER_ID = "microsoft.com";

export const SOCIAL_PROVIDER_IDS = [
    GOOGLE_PROVIDER_ID,
    GITHUB_PROVIDER_ID,
    MICROSOFT_PROVIDER_ID,
] as const;

export type SocialProviderId = (typeof SOCIAL_PROVIDER_IDS)[number];

export const isSocialProviderId = (value: unknown): value is SocialProviderId =>
    typeof value === "string" &&
    (SOCIAL_PROVIDER_IDS as readonly string[]).includes(value);

import {
    PREFERENCE_COOKIE_MAX_AGE_SECONDS,
    setCookie,
} from "@repo/shared/utils/helpers/cookies";
import { SOCIAL_PROVIDER_IDS, type SocialProviderId } from "./providers";

export const LAST_SIGN_IN_METHOD_COOKIE = "bp:last-sign-in-method";

export const PASSWORD_SIGN_IN_METHOD = "password";
export const EMAIL_LINK_SIGN_IN_METHOD = "emailLink";

export type SignInMethod =
    | typeof PASSWORD_SIGN_IN_METHOD
    | typeof EMAIL_LINK_SIGN_IN_METHOD
    | SocialProviderId;

const SIGN_IN_METHODS: readonly string[] = [
    PASSWORD_SIGN_IN_METHOD,
    EMAIL_LINK_SIGN_IN_METHOD,
    ...SOCIAL_PROVIDER_IDS,
];

export const parseLastSignInMethod = (
    raw: string | null | undefined
): SignInMethod | null =>
    raw && SIGN_IN_METHODS.includes(raw) ? (raw as SignInMethod) : null;

export const rememberLastSignInMethod = (method: SignInMethod): void => {
    setCookie(
        LAST_SIGN_IN_METHOD_COOKIE,
        method,
        PREFERENCE_COOKIE_MAX_AGE_SECONDS
    );
};

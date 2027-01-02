"use client";

import {
    getAuthClient,
    isNewAccount,
    signInWithProvider,
} from "@repo/auth/client";
import { rememberLastSignInMethod } from "@repo/auth/last-sign-in-method";
import type { SocialProviderId } from "@repo/auth/providers";
import { getDictionary } from "@repo/internationalization/client";
import type { AuthMePayload } from "@repo/sdk/src/actions/auth/action";
import { isSignUpRefused } from "@repo/shared/utils/helpers/signUpRefusal";
import { signOut, type UserCredential } from "firebase/auth";
import { apiClient } from "@/shared/lib/client";
import { isSecondFactorRequiredCode } from "@/shared/lib/secondFactorNavigation";
import { readPanelSignupOrigin } from "@/shared/lib/signupOrigin";

export type SocialApiSignInResult = {
    idToken: string;
    user: AuthMePayload | null;
};

/**
 * The account has the second factor on: the Firebase user stays signed in so the challenge
 * can answer for it, and no session cookie exists until it does.
 */
export class SecondFactorRequiredError extends Error {
    constructor() {
        super("Second factor required");
        this.name = "SecondFactorRequiredError";
    }
}

export type SocialApiSignInOptions = {
    onAccountCreated?: () => void;
};

/**
 * Provider popup (Firebase client) → Firebase ID token → SDK `authApi.signInWithProvider`,
 * which resolves the profile, then persists the same ID token as the app's session cookie.
 */
export async function signInWithProviderViaApi(
    providerId: SocialProviderId,
    { onAccountCreated }: SocialApiSignInOptions = {}
): Promise<SocialApiSignInResult> {
    const auth = getAuthClient();
    const result = await signInWithProvider(providerId);
    rememberLastSignInMethod(providerId);

    const reportAccountCreated = isNewAccount(result)
        ? onAccountCreated
        : undefined;

    // The popup has already signed the Firebase client in. If the API turns the account
    // away, that client user has to go, or the screens keep treating it as signed in.
    try {
        return await exchangeForApiSession(result, reportAccountCreated);
    } catch (error) {
        if (!(error instanceof SecondFactorRequiredError)) {
            await signOut(auth).catch(() => null);
        }
        throw error;
    }
}

async function errorCodeOf(response: Response | null): Promise<unknown> {
    try {
        const body = (await response?.json()) as
            | { error?: { code?: unknown } }
            | undefined;
        return body?.error?.code;
    } catch {
        return null;
    }
}

function sessionNotEstablishedError(): Error {
    return new Error(
        getDictionary().dictionary.packages.auth.provider.session.notEstablished
    );
}

async function exchangeForApiSession(
    result: UserCredential,
    reportAccountCreated: (() => void) | undefined
): Promise<SocialApiSignInResult> {
    const idToken = await result.user.getIdToken();
    if (!idToken) {
        throw sessionNotEstablishedError();
    }

    // A refused sign-up is not an account. Reported before the session write: the sign-in
    // screens follow it with a full page load, which can drop an event sent later.
    const { user } = await apiClient.authApi
        .signInWithProvider({
            idToken,
            locale: getDictionary().locale,
            signupOrigin: readPanelSignupOrigin(),
        })
        .catch((error: unknown) => {
            if (!isSignUpRefused(error)) {
                reportAccountCreated?.();
            }
            throw error;
        });
    reportAccountCreated?.();

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const sessionRes = await fetch(`${origin}/api/auth/session`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
    }).catch(() => null);

    if (!sessionRes?.ok) {
        if (isSecondFactorRequiredCode(await errorCodeOf(sessionRes))) {
            apiClient.setAuthorizationHeader(idToken);
            throw new SecondFactorRequiredError();
        }
        throw sessionNotEstablishedError();
    }

    apiClient.setAuthorizationHeader(idToken);

    return { idToken, user };
}

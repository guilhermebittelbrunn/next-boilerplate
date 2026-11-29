import { GOOGLE_PROVIDER_ID } from "@repo/auth/providers";
import type { AccountDTO } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    analyticsMethodOf,
    firstLinkedSocialProvider,
    hasSignInMethod,
    isPopupDismissed,
    lacksPasswordProvider,
    PASSWORD_PROVIDER_ID,
    socialProviderLabel,
} from "@/shared/lib/signInMethods";

function accountWith(...providerIds: string[]): AccountDTO {
    return {
        providerData: providerIds.map((providerId) => ({
            providerId,
            uid: `${providerId}-uid`,
            displayName: null,
            email: "owner@example.com",
            phoneNumber: null,
        })),
    } as unknown as AccountDTO;
}

describe("hasSignInMethod", () => {
    it("answers true while the account is still loading", () => {
        expect(hasSignInMethod(undefined, PASSWORD_PROVIDER_ID)).toBe(true);
        expect(hasSignInMethod(undefined, GOOGLE_PROVIDER_ID)).toBe(true);
    });

    it("finds only the providers the account lists", () => {
        const googleOnly = accountWith(GOOGLE_PROVIDER_ID);

        expect(hasSignInMethod(googleOnly, GOOGLE_PROVIDER_ID)).toBe(true);
        expect(hasSignInMethod(googleOnly, PASSWORD_PROVIDER_ID)).toBe(false);
    });

    it("answers false for an account with no provider at all", () => {
        expect(hasSignInMethod(accountWith(), PASSWORD_PROVIDER_ID)).toBe(
            false
        );
    });
});

describe("lacksPasswordProvider", () => {
    it.each([
        ["loading", undefined, false],
        ["Google only", accountWith(GOOGLE_PROVIDER_ID), true],
        ["password only", accountWith(PASSWORD_PROVIDER_ID), false],
        [
            "password and Google",
            accountWith(PASSWORD_PROVIDER_ID, GOOGLE_PROVIDER_ID),
            false,
        ],
    ])("%s → %s", (_label, account, expected) => {
        expect(lacksPasswordProvider(account)).toBe(expected);
    });
});

describe("isPopupDismissed", () => {
    it.each(["auth/popup-closed-by-user", "auth/cancelled-popup-request"])(
        "treats %s as a change of mind",
        (code) => {
            expect(isPopupDismissed({ code })).toBe(true);
        }
    );

    it.each([
        { code: "auth/popup-blocked" },
        { code: "auth/credential-already-in-use" },
        { code: 42 },
        new Error("network"),
        null,
        undefined,
        "auth/popup-closed-by-user",
    ])("does not swallow %j", (error) => {
        expect(isPopupDismissed(error)).toBe(false);
    });
});

describe("firstLinkedSocialProvider", () => {
    it.each([
        ["conta carregando", undefined, "google.com"],
        ["só senha", accountWith(PASSWORD_PROVIDER_ID), "google.com"],
        ["só GitHub", accountWith("github.com"), "github.com"],
        ["só Microsoft", accountWith("microsoft.com"), "microsoft.com"],
        [
            "GitHub e Google, na ordem da tela",
            accountWith("github.com", GOOGLE_PROVIDER_ID),
            "google.com",
        ],
    ])("%s → %s", (_label, account, expected) => {
        expect(firstLinkedSocialProvider(account)).toBe(expected);
    });
});

describe("socialProviderLabel e analyticsMethodOf", () => {
    const labels = { google: "G", github: "GH", microsoft: "MS" };

    it.each([
        ["google.com", "G", "google"],
        ["github.com", "GH", "github"],
        ["microsoft.com", "MS", "microsoft"],
    ] as const)("%s → %s / %s", (providerId, label, method) => {
        expect(socialProviderLabel(providerId, labels)).toBe(label);
        expect(analyticsMethodOf(providerId)).toBe(method);
    });
});

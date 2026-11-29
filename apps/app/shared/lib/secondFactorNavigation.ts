"use client";

import { SECOND_FACTOR_REQUIRED_CODE } from "@repo/auth/types";

export function secondFactorPathFor(locale: string): string {
    return `/${locale}/sign-in/second-factor`;
}

export function isSecondFactorRequiredCode(code: unknown): boolean {
    return code === SECOND_FACTOR_REQUIRED_CODE;
}

/** Carries the sign-in screen's `redirect` along, so the challenge lands where the sign-in would. */
export function goToSecondFactor(locale: string): void {
    const carried = new URLSearchParams(window.location.search).get("redirect");
    const challengePath = secondFactorPathFor(locale);
    window.location.replace(
        carried
            ? `${challengePath}?redirect=${encodeURIComponent(carried)}`
            : challengePath
    );
}

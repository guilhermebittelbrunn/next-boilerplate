import type { SignUpAccessMode } from "@repo/sdk/src/actions/auth/action";

const MODES = ["open", "invite", "closed"] as const;

/** A value that is set but unknown closes sign-up: a typo must not open a private deployment. */
export function readSignupAccessMode(raw: string | undefined): {
    mode: SignUpAccessMode;
    valid: boolean;
} {
    const value = raw?.trim().toLowerCase();
    if (!value) {
        return { mode: "open", valid: true };
    }
    const mode = MODES.find((known) => known === value);
    return mode ? { mode, valid: true } : { mode: "closed", valid: false };
}

import { createHash } from "node:crypto";
import { authEmulatorOrigin } from "@repo/auth/emulator";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";

const RANGE_URL = "https://api.pwnedpasswords.com/range";
const LOOKUP_TIMEOUT_MS = 2000;
const PREFIX_LENGTH = 5;

const isLookupEnabled = (): boolean =>
    env.PWNED_PASSWORDS_ENABLED?.trim().toLowerCase() !== "false" &&
    !authEmulatorOrigin();

// The padding lines the service adds carry a count of zero.
const hasLeakedSuffix = (body: string, suffix: string): boolean =>
    body.split("\n").some((line) => {
        const [candidate, count] = line.trim().split(":");
        return candidate === suffix && Number(count) > 0;
    });

const logLookupFailure = (requestId: string | null, reason: string): void =>
    logEvent("auth", "pwned-password-lookup-failed", { requestId, reason });

/** Fails open: a lookup that cannot be completed never blocks the password. */
export async function isPwnedPassword(
    password: string,
    requestId: string | null
): Promise<boolean> {
    if (!isLookupEnabled()) {
        return false;
    }

    // SHA-1 is what the range API is indexed by; the digest is never stored.
    const hash = createHash("sha1")
        .update(password)
        .digest("hex")
        .toUpperCase();
    try {
        const response = await fetch(
            `${RANGE_URL}/${hash.slice(0, PREFIX_LENGTH)}`,
            {
                headers: {
                    "Add-Padding": "true",
                    "User-Agent": "compromised-password-check",
                },
                cache: "no-store",
                signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
            }
        );
        if (!response.ok) {
            logLookupFailure(requestId, `http-${response.status}`);
            return false;
        }
        return hasLeakedSuffix(
            await response.text(),
            hash.slice(PREFIX_LENGTH)
        );
    } catch (error) {
        logLookupFailure(
            requestId,
            error instanceof Error ? error.name : "unknown"
        );
        return false;
    }
}

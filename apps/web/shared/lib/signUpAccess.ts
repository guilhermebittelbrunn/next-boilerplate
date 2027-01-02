import type { SignUpAccess } from "@repo/sdk/src/actions/auth/action";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { apiClient } from "@/shared/lib/client";

/** Whatever goes wrong, the page renders the usual form: the API still refuses on submit. */
export async function loadSignUpAccess(): Promise<SignUpAccess> {
    if (env.NEXT_PUBLIC_API_URL) {
        try {
            return await apiClient.authApi.signUpAccess();
        } catch {
            // Logged below, together with the missing URL.
        }
    }
    logEvent("auth", "sign-up-access-unavailable");
    return { mode: "open", waitlist: false };
}

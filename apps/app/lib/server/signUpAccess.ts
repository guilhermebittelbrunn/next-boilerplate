import type { SignUpAccess } from "@repo/sdk/src/actions/auth/action";
import { Client } from "@repo/sdk/src/client/index";
import { logEvent } from "@repo/shared/utils/helpers/log";

/**
 * Whatever goes wrong, the page renders the usual form: the API still refuses on submit.
 * Not `getServerApiClient`, which answers nothing without a session cookie.
 */
export async function readSignUpAccess(): Promise<SignUpAccess> {
    const url = process.env.NEXT_PUBLIC_API_URL;
    if (url) {
        try {
            const client = new Client({
                url,
                project: "app",
                context: "common",
            });
            return await client.authApi.signUpAccess();
        } catch {
            // Logged below, together with the missing URL.
        }
    }
    logEvent("auth", "sign-up-access-unavailable");
    return { mode: "open", waitlist: false };
}

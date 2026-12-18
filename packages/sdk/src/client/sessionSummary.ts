import type { SessionSummaryReader } from "@repo/auth/types";
import { UserType } from "../types/user/user";
import type { Project } from "./base";
import { Client } from "./index";

/**
 * Server-side only, one client per read for the same reason as `createSessionAuthority`.
 * `/auth/me` decides whether there is a session; `/account` only adds the name and the
 * avatar, and refuses a common account that has not confirmed its address yet, which
 * still counts as signed in.
 */
export function createSessionSummaryReader(
    url: string | undefined,
    project: Project
): SessionSummaryReader {
    return {
        async read(credential, userAgent) {
            if (!url) {
                return null;
            }
            const client = new Client({ url, project, context: "common" });
            client.setAuthorizationHeader(credential);
            if (userAgent) {
                client.setHeader("User-Agent", userAgent);
            }
            const [me, account] = await Promise.allSettled([
                client.authApi.me(),
                client.account.me(),
            ]);
            if (
                me.status !== "fulfilled" ||
                typeof me.value?.uid !== "string"
            ) {
                return null;
            }
            const profile =
                account.status === "fulfilled" ? account.value : null;
            return {
                kind: me.value.type === UserType.ADMIN ? "admin" : "common",
                email: me.value.email ?? null,
                displayName: profile?.displayName ?? null,
                avatarUrl: profile?.avatarUrl ?? null,
            };
        },
    };
}

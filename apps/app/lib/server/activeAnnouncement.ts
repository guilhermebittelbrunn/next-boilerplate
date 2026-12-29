import type { Locale } from "@repo/internationalization/utils";
import type { Client } from "@repo/sdk/src/client/index";
import type { ActiveAnnouncementDTO } from "@repo/sdk/src/types";
import { cookies } from "next/headers";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { getAppSessionUser } from "@/lib/server/authSession";
import {
    mayBeImpersonating,
    resolvePanelSnapshot,
} from "@/lib/server/panelSnapshot";
import { deriveAuthRequestProps } from "@/shared/lib/authRequestHeaders";
import {
    DISMISSED_ANNOUNCEMENTS_COOKIE,
    parseDismissedAnnouncements,
} from "@/shared/lib/dismissedAnnouncements";

export type ActiveAnnouncement = ActiveAnnouncementDTO & {
    /** Measured on the server, so a wrong browser clock does not cut the window. */
    expiresInMs: number;
};

/** Without the headers the API answers as the admin, not as the person being viewed. */
async function actAsImpersonated(client: Client): Promise<void> {
    const [user, snapshot] = await Promise.all([
        getAppSessionUser(),
        resolvePanelSnapshot(),
    ]);
    if (!(user && snapshot.profileKind)) {
        return;
    }
    const { props } = deriveAuthRequestProps({
        uid: user.uid,
        profileKind: snapshot.profileKind,
        panelRole: snapshot.panelRequestRole,
        impersonatedUid: snapshot.impersonatedFirebaseUid,
    });
    client.setAuthRequestContext(props);
}

/**
 * The announcement the common panel should show, or `null`. It never rejects: the layout
 * leaves the promise unawaited while it redirects, and no announcement is worth the panel.
 */
export async function resolveActiveAnnouncement(
    locale: Locale
): Promise<ActiveAnnouncement | null> {
    try {
        const client = await getServerApiClient("common");
        if (!client) {
            return null;
        }
        if (await mayBeImpersonating()) {
            await actAsImpersonated(client);
        }

        const announcement = await client.announcement.active(locale);
        if (!announcement) {
            return null;
        }

        const dismissed = parseDismissedAnnouncements(
            (await cookies()).get(DISMISSED_ANNOUNCEMENTS_COOKIE)?.value
        );
        return dismissed.includes(announcement.dismissKey)
            ? null
            : {
                  ...announcement,
                  expiresInMs: Date.parse(announcement.endsAt) - Date.now(),
              };
    } catch {
        return null;
    }
}

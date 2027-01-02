"use client";

import { getDictionary } from "@repo/internationalization/client";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";

type UserLastAccessProps = {
    lastAccessAt: string | Date | null | undefined;
    lastTokenRefreshAt: string | Date | null | undefined;
};

/**
 * A token refresh measures the authentication provider, not product use, so it is shown
 * dimmed and labelled: reading it as a real access would answer with a different number.
 */
export function UserLastAccess({
    lastAccessAt,
    lastTokenRefreshAt,
}: UserLastAccessProps) {
    const { dictionary } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const labels = dictionary.apps.app.pages.admin.users.list.lastAccess;

    if (lastAccessAt) {
        return (
            <span className="whitespace-nowrap">
                {formatDateTime(lastAccessAt)}
            </span>
        );
    }

    if (lastTokenRefreshAt) {
        return (
            <span
                className="whitespace-nowrap text-muted-foreground italic"
                title={labels.approximate}
            >
                {formatDateTime(lastTokenRefreshAt)}
            </span>
        );
    }

    return <span className="text-muted-foreground">{labels.never}</span>;
}

export const DISMISSED_ANNOUNCEMENTS_COOKIE = "bp:dismissed-announcements";

const DISMISSED_LIMIT = 10;
const DISMISS_KEY = /^[0-9a-f]{16}$/;
const SEPARATOR = ".";

/** The cookie is writable by anyone, so whatever is not a key is dropped. */
export function parseDismissedAnnouncements(
    value: string | null | undefined
): string[] {
    return (value ?? "")
        .split(SEPARATOR)
        .filter((key) => DISMISS_KEY.test(key));
}

/** The new cookie value, keeping the latest keys so closing one never brings another back. */
export function appendDismissedAnnouncement(
    value: string | null | undefined,
    key: string
): string {
    const others = parseDismissedAnnouncements(value).filter(
        (stored) => stored !== key
    );
    return [...others, key].slice(-DISMISSED_LIMIT).join(SEPARATOR);
}

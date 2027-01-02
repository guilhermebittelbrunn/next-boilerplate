/**
 * Page sizes live here, away from the data hooks, so a Server Component can prefetch with
 * the same size without pulling the browser-side API client into its bundle.
 */
export const ENTITIES_PAGE_SIZE = 20;

export const USERS_PAGE_SIZE = 20;

/** How long typing has to stop before a server-side list search is sent. */
export const LIST_SEARCH_DEBOUNCE_MS = 300;

export const AUDIT_EVENTS_PAGE_SIZE = 20;

export const USER_RECENT_EVENTS_LIMIT = 10;

export const FAILED_JOBS_PAGE_SIZE = 20;
export const ANNOUNCEMENTS_PAGE_SIZE = 20;
export const FEEDBACK_PAGE_SIZE = 20;

export const ACCOUNT_ACTIVITY_PAGE_SIZE = 20;

export const CREDIT_ENTRIES_PAGE_SIZE = 20;

export const NOTIFICATIONS_PAGE_SIZE = 10;

/**
 * How often the bell asks for the unread count while the tab is visible. Each request
 * costs about four Firestore reads (three in the guard, one aggregation), so a shorter
 * interval multiplies the free daily quota spent per open tab.
 */
export const NOTIFICATIONS_POLL_INTERVAL_MS = 120_000;

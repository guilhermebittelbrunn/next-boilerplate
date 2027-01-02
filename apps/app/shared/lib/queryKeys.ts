/**
 * Centralized, typed React Query key factory.
 *
 * Use these instead of scattered string constants so invalidation and cache
 * writes stay consistent across hooks (lists, details) and so server prefetch
 * (RSC) and client hooks share the exact same keys.
 *
 * Hierarchy enables prefix invalidation: invalidating `entities.all` clears
 * every entity query; `entities.list()` clears just the list, etc.
 */
export const queryKeys = {
    account: {
        all: ["account"] as const,
        me: () => [...queryKeys.account.all, "me"] as const,
        sessions: () => [...queryKeys.account.all, "sessions"] as const,
        secondFactor: () => [...queryKeys.account.all, "secondFactor"] as const,
        activity: () => [...queryKeys.account.all, "activity"] as const,
    },
    announcements: {
        all: ["announcements"] as const,
        list: () => [...queryKeys.announcements.all, "list"] as const,
        detail: (id: string) =>
            [...queryKeys.announcements.all, "detail", id] as const,
    },
    auth: {
        all: ["auth"] as const,
        emailLinkAvailability: () =>
            [...queryKeys.auth.all, "emailLinkAvailability"] as const,
        signInProviders: () =>
            [...queryKeys.auth.all, "signInProviders"] as const,
    },
    emailVerification: {
        all: ["emailVerification"] as const,
        codeStatus: () =>
            [...queryKeys.emailVerification.all, "codeStatus"] as const,
    },
    ai: {
        all: ["ai"] as const,
        availability: () => [...queryKeys.ai.all, "availability"] as const,
    },
    auditEvents: {
        all: ["auditEvents"] as const,
        // The filters belong in the key because the API resolves each combination as a
        // different query; without them the cache would mix periods and users.
        list: (filters?: {
            userId?: string;
            from?: string;
            to?: string;
            level?: string;
        }) =>
            [
                ...queryKeys.auditEvents.all,
                "list",
                filters?.userId ?? "all",
                filters?.from ?? "",
                filters?.to ?? "",
                filters?.level ?? "all",
            ] as const,
        // Its own key: `list` caches the pages of an infinite query, a different shape.
        recentByUser: (userId: string) =>
            [...queryKeys.auditEvents.all, "recentByUser", userId] as const,
    },
    entities: {
        all: ["entities"] as const,
        // Without a term the key stays the plain list one, which the server prefetch uses
        // and which is a prefix of every search, so invalidating it reaches them too.
        list: (search?: string) =>
            search
                ? ([...queryKeys.entities.all, "list", search] as const)
                : ([...queryKeys.entities.all, "list"] as const),
        summary: () => [...queryKeys.entities.all, "summary"] as const,
        usage: () => [...queryKeys.entities.all, "usage"] as const,
        detail: (id: string) =>
            [...queryKeys.entities.all, "detail", id] as const,
    },
    featureFlags: {
        all: ["featureFlags"] as const,
        list: () => [...queryKeys.featureFlags.all, "list"] as const,
        decisions: () => [...queryKeys.featureFlags.all, "decisions"] as const,
    },
    notifications: {
        all: ["notifications"] as const,
        list: () => [...queryKeys.notifications.all, "list"] as const,
        unreadCount: () =>
            [...queryKeys.notifications.all, "unreadCount"] as const,
    },
    feedback: {
        all: ["feedback"] as const,
        list: (filters?: { status?: string }) =>
            [
                ...queryKeys.feedback.all,
                "list",
                filters?.status ?? "all",
            ] as const,
    },
    invitation: {
        all: ["invitation"] as const,
        preview: (token: string) =>
            [...queryKeys.invitation.all, "preview", token] as const,
    },
    userInvitation: {
        all: ["userInvitation"] as const,
        preview: (token: string) =>
            [...queryKeys.userInvitation.all, "preview", token] as const,
    },
    organization: {
        all: ["organization"] as const,
        detail: () => [...queryKeys.organization.all, "detail"] as const,
        members: () => [...queryKeys.organization.all, "members"] as const,
        invitations: () =>
            [...queryKeys.organization.all, "invitations"] as const,
    },
    users: {
        all: ["users"] as const,
        lists: () => [...queryKeys.users.all, "list"] as const,
        // `type` is part of the key because the API scopes the listing server-side —
        // the admin list and the impersonation (common-only) list are different data.
        list: (filter: { type?: string; email?: string } = {}) =>
            [
                ...queryKeys.users.lists(),
                filter.type ?? "all",
                filter.email ?? "",
            ] as const,
        summary: () => [...queryKeys.users.all, "summary"] as const,
        invitations: () => [...queryKeys.users.all, "invitations"] as const,
        activitySummary: () =>
            [...queryKeys.users.all, "activitySummary"] as const,
        detail: (id: string) => [...queryKeys.users.all, "detail", id] as const,
        overview: (id: string) =>
            [...queryKeys.users.all, "overview", id] as const,
        signupOrigins: (days: number) =>
            [...queryKeys.users.all, "signupOrigins", days] as const,
    },
    payments: {
        all: ["payments"] as const,
        // The API picks the plan currency from the locale, so each locale is its own catalog.
        plans: (locale: string) =>
            [...queryKeys.payments.all, "plans", locale] as const,
        products: (locale: string) =>
            [...queryKeys.payments.all, "products", locale] as const,
        purchases: () => [...queryKeys.payments.all, "purchases"] as const,
        withdrawals: () => [...queryKeys.payments.all, "withdrawals"] as const,
        credits: () => [...queryKeys.payments.all, "credits"] as const,
        creditEntries: () =>
            [...queryKeys.payments.all, "credits", "entries"] as const,
        summary: () => [...queryKeys.payments.all, "summary"] as const,
        planPrices: () => [...queryKeys.payments.all, "planPrices"] as const,
    },
    waitlist: {
        all: ["waitlist"] as const,
        summary: () => [...queryKeys.waitlist.all, "summary"] as const,
        launchNoticePreview: (locale: string) =>
            [...queryKeys.waitlist.all, "launchNoticePreview", locale] as const,
    },
    failedJobs: {
        all: ["failedJobs"] as const,
        list: () => [...queryKeys.failedJobs.all, "list"] as const,
    },
    health: () => ["health"] as const,
} as const;

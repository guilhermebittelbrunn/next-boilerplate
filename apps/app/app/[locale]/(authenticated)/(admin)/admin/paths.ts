import type { globalTranslations } from "@repo/internationalization/translations/global";
import { withLocalePath } from "@/shared/lib/localePath";

export const ADMIN_ROUTES = (
    dictionary: (typeof globalTranslations)[keyof typeof globalTranslations],
    locale: string
) => {
    const buildPath = (path: string) => withLocalePath(locale, path);

    return {
        root: {
            label: dictionary?.apps.app.pages.admin.routes.administration,
            url: buildPath("/admin"),
        },
        users: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform.users
                    .list,
                url: buildPath("/admin/users"),
            },
            create: {
                label: dictionary?.apps.app.pages.admin.routes.platform.users
                    .create,
                url: buildPath("/admin/users/create"),
            },
            update: (id: string) => ({
                label: dictionary?.apps.app.pages.admin.routes.platform.users
                    .update,
                url: buildPath(`/admin/users/edit/${id}`),
            }),
            overview: (id: string) => ({
                label: dictionary?.apps.app.pages.admin.routes.platform.users
                    .overview,
                url: buildPath(`/admin/users/${id}`),
            }),
        },
        audit: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform.audit
                    .list,
                url: buildPath("/admin/audit"),
            },
            byUser: (userId: string) =>
                buildPath(`/admin/audit?userId=${encodeURIComponent(userId)}`),
        },
        feedback: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform.feedback
                    .list,
                url: buildPath("/admin/feedback"),
            },
        },
        jobs: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform.jobs
                    .list,
                url: buildPath("/admin/jobs"),
            },
        },
        featureFlags: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform
                    .featureFlags.list,
                url: buildPath("/admin/feature-flags"),
            },
        },
        announcements: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform
                    .announcements.list,
                url: buildPath("/admin/announcements"),
            },
            create: {
                label: dictionary?.apps.app.pages.admin.routes.platform
                    .announcements.create,
                url: buildPath("/admin/announcements/create"),
            },
            update: (id: string) => ({
                label: dictionary?.apps.app.pages.admin.routes.platform
                    .announcements.update,
                url: buildPath(`/admin/announcements/edit/${id}`),
            }),
        },
        prices: {
            list: {
                label: dictionary?.apps.app.pages.admin.routes.platform.prices
                    .list,
                url: buildPath("/admin/prices"),
            },
        },
        account: {
            label: dictionary?.apps.app.pages.admin.routes.platform.account,
            url: buildPath("/admin/account"),
        },
    };
};

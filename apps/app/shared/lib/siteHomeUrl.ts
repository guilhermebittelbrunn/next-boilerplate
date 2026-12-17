import { isSingleLayout } from "@repo/next-config/app-layout";
import { env } from "@/env";

/** The landing home: same domain in `single`; otherwise absent without its URL. */
export const siteHomeUrl = (locale: string): string | null => {
    if (isSingleLayout()) {
        return `/${locale}`;
    }
    return env.NEXT_PUBLIC_WEB_URL
        ? `${env.NEXT_PUBLIC_WEB_URL}/${locale}`
        : null;
};

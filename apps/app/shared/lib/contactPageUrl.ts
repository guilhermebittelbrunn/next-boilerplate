import { isSingleLayout } from "@repo/next-config/app-layout";
import { env } from "@/env";

/**
 * The contact form lives in the marketing app, on the same domain in the `single`
 * layout. Otherwise, without its URL, callers drop the link.
 */
export const contactPageUrl = (locale: string): string | null => {
    if (isSingleLayout()) {
        return `/${locale}/contact`;
    }
    return env.NEXT_PUBLIC_WEB_URL
        ? `${env.NEXT_PUBLIC_WEB_URL}/${locale}/contact`
        : null;
};

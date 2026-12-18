import { isSingleLayout } from "@repo/next-config/app-layout";
import { env } from "@/env";

/**
 * The privacy policy lives in the marketing app. In the `single` layout it shares the
 * domain, so the path is enough. Otherwise, without its URL, callers drop the link and
 * keep working.
 */
export const privacyPolicyUrl = (locale: string): string | null => {
    if (isSingleLayout()) {
        return `/${locale}/legal/privacy`;
    }
    return env.NEXT_PUBLIC_WEB_URL
        ? `${env.NEXT_PUBLIC_WEB_URL}/${locale}/legal/privacy`
        : null;
};

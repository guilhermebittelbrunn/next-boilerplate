import type { Locale } from "@repo/internationalization/utils";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";

export function formatArticleDate(publishedAt: string, locale: Locale): string {
    return new Intl.DateTimeFormat(toBcp47Locale(locale), {
        dateStyle: "long",
        // A date without time is midnight UTC; any server west of it would show the eve.
        timeZone: "UTC",
    }).format(new Date(publishedAt));
}

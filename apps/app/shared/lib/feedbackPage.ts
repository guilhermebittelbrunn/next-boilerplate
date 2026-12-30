import { locales } from "@repo/internationalization/utils";
import { FEEDBACK_PAGE_MAX_LENGTH } from "@repo/shared/utils/helpers/feedback";

/** The screen's path without the locale prefix, which travels in its own field. */
export function feedbackPageFrom(pathname: string): string {
    const [, first, ...rest] = pathname.split("/");
    const path = (locales as readonly string[]).includes(first ?? "")
        ? `/${rest.join("/")}`
        : pathname;
    return path.slice(0, FEEDBACK_PAGE_MAX_LENGTH);
}

import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchLaunchNoticePreview(locale: string) {
    return apiClient.waitlist.launchNoticePreview(locale);
}

export const useLaunchNoticePreview = (locale: string, enabled: boolean) =>
    useAuthorizedQuery({
        queryKey: queryKeys.waitlist.launchNoticePreview(locale),
        queryFn: () => fetchLaunchNoticePreview(locale),
        enabled,
    });

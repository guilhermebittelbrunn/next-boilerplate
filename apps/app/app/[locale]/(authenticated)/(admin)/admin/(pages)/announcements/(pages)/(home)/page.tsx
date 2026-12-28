import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { ANNOUNCEMENTS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { AnnouncementsListClient } from "./AnnouncementsListClient";

export const generateMetadata = panelPageMetadata("/admin/announcements");

export default async function AnnouncementsPage() {
    const queryClient = new QueryClient();

    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchInfiniteQuery({
                queryKey: queryKeys.announcements.list(),
                queryFn: () =>
                    client.announcement.list({
                        limit: ANNOUNCEMENTS_PAGE_SIZE,
                    }),
                initialPageParam: null as string | null,
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <AnnouncementsListClient />
        </HydrationBoundary>
    );
}

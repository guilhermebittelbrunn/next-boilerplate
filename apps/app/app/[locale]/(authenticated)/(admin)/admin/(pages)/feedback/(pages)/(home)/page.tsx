import { isFeedbackEnabled } from "@repo/shared/utils/helpers/feedback";
import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { FEEDBACK_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { FeedbackListClient } from "./FeedbackListClient";

export const generateMetadata = panelPageMetadata("/admin/feedback");

export default async function FeedbackPage() {
    if (!isFeedbackEnabled()) {
        notFound();
    }

    const queryClient = new QueryClient();

    // Prefetch on the server so the list paints without a client waterfall.
    // Skipped while impersonating (the admin area redirects out of it anyway).
    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchInfiniteQuery({
                queryKey: queryKeys.feedback.list(),
                queryFn: () =>
                    client.feedback.list({ limit: FEEDBACK_PAGE_SIZE }),
                initialPageParam: null as string | null,
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <FeedbackListClient />
        </HydrationBoundary>
    );
}

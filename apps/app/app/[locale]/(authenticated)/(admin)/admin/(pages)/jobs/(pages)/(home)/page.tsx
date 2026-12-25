import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { FAILED_JOBS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { FailedJobsClient } from "./FailedJobsClient";

export const generateMetadata = panelPageMetadata("/admin/jobs");

export default async function FailedJobsPage() {
    const queryClient = new QueryClient();

    // Skipped while impersonating (the admin area redirects out of it anyway).
    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchInfiniteQuery({
                queryKey: queryKeys.failedJobs.list(),
                queryFn: () =>
                    client.job.listFailed({ limit: FAILED_JOBS_PAGE_SIZE }),
                initialPageParam: null as string | null,
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <FailedJobsClient />
        </HydrationBoundary>
    );
}

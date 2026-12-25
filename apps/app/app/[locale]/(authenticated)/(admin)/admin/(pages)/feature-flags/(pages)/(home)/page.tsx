import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { FeatureFlagsClient } from "./FeatureFlagsClient";

export const generateMetadata = panelPageMetadata("/admin/feature-flags");

export default async function FeatureFlagsPage() {
    const queryClient = new QueryClient();

    // Prefetch on the server so the screen paints without a client waterfall.
    // Skipped while impersonating (the admin area redirects out of it anyway).
    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.featureFlags.list(),
                queryFn: () => client.featureFlag.list(),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <FeatureFlagsClient />
        </HydrationBoundary>
    );
}

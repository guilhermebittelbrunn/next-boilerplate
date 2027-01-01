import { isSubscriptionMode } from "@repo/next-config/product-mode";
import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { PlanPricesClient } from "./PlanPricesClient";

export const generateMetadata = panelPageMetadata("/admin/prices");

export default async function PlanPricesPage() {
    if (!isSubscriptionMode()) {
        notFound();
    }

    const queryClient = new QueryClient();

    // Skipped while impersonating (the admin area redirects out of it anyway).
    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.payments.planPrices(),
                queryFn: () => client.payments.listPlanPrices(),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <PlanPricesClient />
        </HydrationBoundary>
    );
}

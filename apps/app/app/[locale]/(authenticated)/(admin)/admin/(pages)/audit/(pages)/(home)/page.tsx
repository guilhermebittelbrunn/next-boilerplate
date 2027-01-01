import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { AUDIT_EVENTS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { parseAuditUserParam } from "../../(validations)/auditUserParam";
import { AuditListClient } from "./AuditListClient";

export const generateMetadata = panelPageMetadata("/admin/audit");

type AuditTrailPageProps = {
    searchParams: Promise<{ userId?: string | string[] }>;
};

export default async function AuditTrailPage({
    searchParams,
}: AuditTrailPageProps) {
    const queryClient = new QueryClient();
    const initialUserId = parseAuditUserParam((await searchParams).userId);
    const filters = initialUserId ? { userId: initialUserId } : {};

    // Prefetch on the server so the list paints without a client waterfall.
    // Skipped while impersonating (the admin area redirects out of it anyway).
    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchInfiniteQuery({
                queryKey: queryKeys.auditEvents.list(filters),
                queryFn: () =>
                    client.audit.list({
                        limit: AUDIT_EVENTS_PAGE_SIZE,
                        ...filters,
                    }),
                initialPageParam: null as string | null,
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            {/* Keyed so that leaving a filtered trail for the plain one starts over. */}
            <AuditListClient
                initialUserId={initialUserId}
                key={initialUserId ?? "all"}
            />
        </HydrationBoundary>
    );
}

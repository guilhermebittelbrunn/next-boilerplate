import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { UserOverviewClient } from "./UserOverviewClient";

export const generateMetadata = panelPageMetadata("/admin/users/[id]");

type UserOverviewPageProps = {
    params: Promise<{ id: string }>;
};

export default async function UserOverviewPage({
    params,
}: UserOverviewPageProps) {
    const { id } = await params;
    const queryClient = new QueryClient();

    if (id && !(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.users.overview(id),
                queryFn: () => client.user.overview(id),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <UserOverviewClient />
        </HydrationBoundary>
    );
}

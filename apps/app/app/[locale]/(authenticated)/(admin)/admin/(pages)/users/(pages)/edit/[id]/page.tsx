import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { EditUserClient } from "./EditUserClient";

type EditUserPageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ from?: string | string[] }>;
};

export default async function EditUserPage({
    params,
    searchParams,
}: EditUserPageProps) {
    const { id } = await params;
    const queryClient = new QueryClient();

    if (id && !(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.users.detail(id),
                queryFn: () => client.user.findById(id),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <EditUserClient
                returnToOverview={(await searchParams).from === "overview"}
            />
        </HydrationBoundary>
    );
}

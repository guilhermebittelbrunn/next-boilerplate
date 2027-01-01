import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { CreateUserClient } from "./CreateUserClient";

export const generateMetadata = panelPageMetadata("/admin/users/create");

export default async function CreateUserPage() {
    const queryClient = new QueryClient();

    if (!(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.users.invitations(),
                queryFn: () => client.user.listInvitations(),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <CreateUserClient />
        </HydrationBoundary>
    );
}

import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { EditAnnouncementClient } from "./EditAnnouncementClient";

type EditAnnouncementPageProps = {
    params: Promise<{ id: string }>;
};

export default async function EditAnnouncementPage({
    params,
}: EditAnnouncementPageProps) {
    const { id } = await params;
    const queryClient = new QueryClient();

    if (id && !(await isImpersonating())) {
        const client = await getServerApiClient("admin");
        if (client) {
            await queryClient.prefetchQuery({
                queryKey: queryKeys.announcements.detail(id),
                queryFn: () => client.announcement.findById(id),
            });
        }
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <EditAnnouncementClient />
        </HydrationBoundary>
    );
}

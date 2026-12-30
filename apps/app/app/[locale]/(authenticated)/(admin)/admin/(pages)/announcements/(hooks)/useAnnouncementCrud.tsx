import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { CreateAnnouncementRequest } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export const useAnnouncementCrud = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const toasts = dictionary.apps.app.pages.admin.announcements.toasts;

    const refresh = () =>
        queryClient.invalidateQueries({
            queryKey: queryKeys.announcements.all,
        });

    const succeeded = (message: string) => async () => {
        await refresh();
        successAlert(message);
    };

    const failed = async (error: unknown) => {
        errorAlert(handleClientError(new FormattedError(error, locale)));
        // It ended elsewhere or ran out, so what is on screen is stale.
        if (apiErrorCodeOf(error) === "ANNOUNCEMENT_ENDED") {
            await refresh();
        }
    };

    const createAnnouncementMutation = useMutation({
        mutationFn: (body: CreateAnnouncementRequest) =>
            apiClient.announcement.create(body),
        onSuccess: succeeded(toasts.created),
        onError: failed,
    });

    const updateAnnouncementMutation = useMutation({
        mutationFn: ({
            id,
            ...body
        }: CreateAnnouncementRequest & { id: string }) =>
            apiClient.announcement.update(id, body),
        onSuccess: succeeded(toasts.updated),
        onError: failed,
    });

    const endAnnouncementMutation = useMutation({
        mutationFn: (id: string) => apiClient.announcement.end(id),
        onSuccess: succeeded(toasts.ended),
        onError: failed,
    });

    return {
        createAnnouncementMutation,
        updateAnnouncementMutation,
        endAnnouncementMutation,
    };
};

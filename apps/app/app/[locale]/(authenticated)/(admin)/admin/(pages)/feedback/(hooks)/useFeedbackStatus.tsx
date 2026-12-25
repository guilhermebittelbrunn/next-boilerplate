import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import {
    FeedbackStatus,
    type UpdateFeedbackStatusRequest,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export const useFeedbackStatus = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const { messages } = dictionary.apps.app.pages.admin.feedback.list;

    return useMutation({
        mutationFn: (request: UpdateFeedbackStatusRequest) =>
            apiClient.feedback.updateStatus(request),
        onSuccess: async (_data, { status }) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.feedback.all,
            });
            successAlert(
                status === FeedbackStatus.RESOLVED
                    ? messages.resolved
                    : messages.reopened
            );
        },
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
    });
};

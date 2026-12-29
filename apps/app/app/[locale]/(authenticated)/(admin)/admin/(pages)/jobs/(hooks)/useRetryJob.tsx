import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

/** Each row is locked on its own, so retrying one does not hold the others. */
export const useRetryJob = () => {
    const { dictionary, locale } = getDictionary();
    const retriedMessage =
        dictionary.apps.app.pages.admin.backgroundJobs.list.retried;
    const { successAlert, errorAlert } = useAlert();
    const queryClient = useQueryClient();
    const inFlight = useRef(new Set<string>());
    const [retryingIds, setRetryingIds] = useState<ReadonlySet<string>>(
        new Set()
    );

    const mutation = useMutation({
        mutationFn: (id: string) => apiClient.job.retry(id),
        onSuccess: () => successAlert(retriedMessage),
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        // Also after a refusal: it means the row on screen is out of date.
        onSettled: async (_data, _error, id) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.failedJobs.all,
            });
            inFlight.current.delete(id);
            setRetryingIds(new Set(inFlight.current));
        },
    });

    const retry = (id: string) => {
        if (inFlight.current.has(id)) {
            return;
        }
        inFlight.current.add(id);
        setRetryingIds(new Set(inFlight.current));
        mutation.mutate(id);
    };

    return { retry, retryingIds };
};

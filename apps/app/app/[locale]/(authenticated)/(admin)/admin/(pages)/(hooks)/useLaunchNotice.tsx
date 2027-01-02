import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

/** One write at a time; the list is read again even when the API refuses, since it moved. */
function useWaitlistWrite<TInput>(
    write: (input: TInput) => Promise<void>,
    successMessage: string
) {
    const { locale } = getDictionary();
    const { errorAlert, successAlert } = useAlert();
    const queryClient = useQueryClient();
    const runningRef = useRef(false);

    const mutation = useMutation({
        mutationFn: write,
        onSuccess: () => successAlert(successMessage),
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSettled: () => {
            runningRef.current = false;
            queryClient.invalidateQueries({
                queryKey: queryKeys.waitlist.all,
            });
        },
    });

    const run = (input: TInput, onSettled?: () => void) => {
        if (runningRef.current) {
            return;
        }
        runningRef.current = true;
        mutation.mutate(input, { onSettled });
    };

    return { run, isPending: mutation.isPending };
}

export const useStartLaunchNotice = () => {
    const { dictionary } = getDictionary();
    return useWaitlistWrite<void>(
        () => apiClient.waitlist.startLaunchNotice(),
        dictionary.apps.app.pages.admin.home.waitlist.launchNotice.dialog
            .started
    );
};

export const useSendLaunchNoticeTest = () => {
    const { dictionary } = getDictionary();
    return useWaitlistWrite<string>(
        (previewLocale) =>
            apiClient.waitlist.sendLaunchNoticeTest({ locale: previewLocale }),
        dictionary.apps.app.pages.admin.home.waitlist.launchNotice.dialog
            .testSent
    );
};

export const useDeleteWaitlist = () => {
    const { dictionary } = getDictionary();
    return useWaitlistWrite<void>(
        () => apiClient.waitlist.deleteAll(),
        dictionary.apps.app.pages.admin.home.waitlist.delete.success
    );
};

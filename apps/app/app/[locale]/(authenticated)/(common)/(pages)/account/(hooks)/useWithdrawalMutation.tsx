import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function useWithdrawalMutation() {
    const queryClient = useQueryClient();
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;

    return useMutation({
        mutationFn: (targetId: string) =>
            apiClient.payments.requestWithdrawal({ targetId }),
        onSuccess: () => successAlert(copy.requested),
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        // Returned so the request stays pending until the screen is up to date, and a
        // refusal also refreshes what is offered.
        onSettled: () =>
            Promise.all(
                [
                    queryKeys.payments.withdrawals(),
                    queryKeys.payments.purchases(),
                    queryKeys.payments.credits(),
                    queryKeys.account.me(),
                ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
            ),
    });
}

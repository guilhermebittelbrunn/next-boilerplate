import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const CHECKOUT_RETURN_PARAMS = ["checkout", "purchase", "session_id"];

/**
 * With the subscription gone, the return URL of its checkout would read as one still
 * waiting to be confirmed, which locks every action of the billing tab.
 */
function forgetCheckoutReturn(): void {
    const url = new URL(window.location.href);
    for (const param of CHECKOUT_RETURN_PARAMS) {
        url.searchParams.delete(param);
    }
    window.history.replaceState(null, "", url.toString());
}

export function useWithdrawalMutation() {
    const queryClient = useQueryClient();
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;

    return useMutation({
        mutationFn: (targetId: string) =>
            apiClient.payments.requestWithdrawal({ targetId }),
        onSuccess: () => {
            forgetCheckoutReturn();
            successAlert(copy.requested);
        },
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

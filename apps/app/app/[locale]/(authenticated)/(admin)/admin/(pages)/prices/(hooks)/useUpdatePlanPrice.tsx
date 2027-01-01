import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export const useUpdatePlanPrice = () => {
    const { dictionary, locale } = getDictionary();
    const updatedMessage =
        dictionary.apps.app.pages.admin.planPrices.list.updated;
    const { successAlert, errorAlert } = useAlert();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            priceId,
            unitAmount,
        }: {
            priceId: string;
            unitAmount: number;
        }) => apiClient.payments.updatePlanPrice(priceId, { unitAmount }),
        // Awaited, so the list already shows the new price when the dialog closes.
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.payments.all,
            });
            successAlert(updatedMessage);
        },
        onError: (error) => {
            errorAlert(handleClientError(new FormattedError(error, locale)));
            // Nearly every refusal here means the list on screen is out of date.
            queryClient.invalidateQueries({
                queryKey: queryKeys.payments.planPrices(),
            });
        },
    });
};

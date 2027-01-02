import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    useMutation,
    useMutationState,
    useQueryClient,
} from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { buildBeginCheckoutParams } from "@/shared/lib/checkoutAnalytics";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const PURCHASE_MUTATION_KEY = ["payments", "purchase"] as const;

/**
 * True from the click on any one-off purchase until the page is gone, whichever section
 * owns the button: success is a full navigation to Stripe, not a state to unlock from.
 */
export function useIsPurchaseRedirecting(): boolean {
    const statuses = useMutationState({
        filters: { mutationKey: PURCHASE_MUTATION_KEY },
        select: (mutation) => mutation.state.status,
    });
    return statuses.some(
        (status) => status === "pending" || status === "success"
    );
}

/** Every action ends on a Stripe-hosted page, so success is a full navigation, not a toast. */
export const usePaymentsMutations = () => {
    const { errorAlert } = useAlert();
    const { locale } = getDictionary();
    const queryClient = useQueryClient();
    const trackEvent = useAnalyticsEvent();

    const formatClientError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    const checkoutMutation = useMutation({
        mutationFn: (input: { priceId: string }) =>
            apiClient.payments.createCheckout({
                priceId: input.priceId,
                locale,
            }),
        onSuccess: ({ url }, { priceId }) => {
            trackEvent(
                ANALYTICS_EVENT.beginCheckout,
                buildBeginCheckoutParams(priceId, "subscription")
            );
            window.location.assign(url);
        },
        onError: (error) => {
            errorAlert(formatClientError(error));
            // The price left the catalog: the list on screen would offer it again.
            if (apiErrorCodeOf(error) === "PAYMENTS_PLAN_NOT_FOUND") {
                queryClient.invalidateQueries({
                    queryKey: queryKeys.payments.plans(locale),
                });
            }
        },
    });

    const portalMutation = useMutation({
        mutationFn: () => apiClient.payments.openPortal({ locale }),
        onSuccess: ({ url }) => window.location.assign(url),
        onError: (error) => errorAlert(formatClientError(error)),
    });

    const purchaseMutation = useMutation({
        mutationKey: PURCHASE_MUTATION_KEY,
        mutationFn: (input: { priceId: string }) =>
            apiClient.payments.createPurchase({
                priceId: input.priceId,
                locale,
            }),
        onSuccess: ({ url }, { priceId }) => {
            trackEvent(
                ANALYTICS_EVENT.beginCheckout,
                buildBeginCheckoutParams(priceId, "one_time")
            );
            window.location.assign(url);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    return { checkoutMutation, portalMutation, purchaseMutation };
};

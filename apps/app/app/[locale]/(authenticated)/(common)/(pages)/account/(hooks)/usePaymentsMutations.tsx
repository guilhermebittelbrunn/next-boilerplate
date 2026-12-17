import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { buildBeginCheckoutParams } from "@/shared/lib/checkoutAnalytics";
import { apiClient } from "@/shared/lib/client";

/** Every action ends on a Stripe-hosted page, so success is a full navigation, not a toast. */
export const usePaymentsMutations = () => {
    const { errorAlert } = useAlert();
    const { locale } = getDictionary();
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
        onError: (error) => errorAlert(formatClientError(error)),
    });

    const portalMutation = useMutation({
        mutationFn: () => apiClient.payments.openPortal({ locale }),
        onSuccess: ({ url }) => window.location.assign(url),
        onError: (error) => errorAlert(formatClientError(error)),
    });

    const purchaseMutation = useMutation({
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

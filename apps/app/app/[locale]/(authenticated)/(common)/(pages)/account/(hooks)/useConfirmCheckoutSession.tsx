import {
    ANALYTICS_EVENT,
    markTransactionTracked,
    wasTransactionTracked,
} from "@repo/analytics/events";
import {
    useAnalyticsEvent,
    useAnalyticsMeasuring,
} from "@repo/analytics/events-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
    buildPurchaseEventParams,
    safeLocalStorage,
} from "@/shared/lib/checkoutAnalytics";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import { usePanelState } from "@/shared/stores/panelStore";

/**
 * Asks the API to read the finished checkout from Stripe, so the plan does not wait for
 * the webhook. A failure stays quiet: the person just paid, the webhook still lands, and
 * the polling next to this hook keeps reading the account meanwhile.
 */
export function useConfirmCheckoutSession(
    sessionId: string | null,
    enabled: boolean
): void {
    const queryClient = useQueryClient();
    const sdkAuthorized = usePanelState((state) => state.sdkAuthorized);
    const confirmedSessionId = useRef<string | null>(null);
    const trackEvent = useAnalyticsEvent();
    const measuring = useAnalyticsMeasuring();
    const { mutate } = useMutation({
        mutationFn: (id: string) =>
            apiClient.payments.confirmCheckout({ sessionId: id }),
        onSuccess: (confirmation, id) => {
            const storage = safeLocalStorage();
            if (wasTransactionTracked(storage, id)) {
                return;
            }
            const params = buildPurchaseEventParams(id, confirmation);
            // A trial or a pending Boleto has no purchase to send, but is marked as well:
            // otherwise every reload of the return URL would ask Stripe for the session again.
            const settled = params
                ? trackEvent(ANALYTICS_EVENT.purchase, params)
                : measuring;
            if (settled) {
                markTransactionTracked(storage, id);
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.account.me() });
            queryClient.invalidateQueries({
                queryKey: queryKeys.payments.purchases(),
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.payments.credits(),
            });
        },
    });

    useEffect(() => {
        if (
            !(enabled && sdkAuthorized && sessionId) ||
            confirmedSessionId.current === sessionId
        ) {
            return;
        }
        confirmedSessionId.current = sessionId;
        mutate(sessionId);
    }, [enabled, sdkAuthorized, sessionId, mutate]);
}

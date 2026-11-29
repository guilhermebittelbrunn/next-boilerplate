import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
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
    const { mutate } = useMutation({
        mutationFn: (id: string) =>
            apiClient.payments.confirmCheckout({ sessionId: id }),
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.account.me() });
            queryClient.invalidateQueries({
                queryKey: queryKeys.payments.purchases(),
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

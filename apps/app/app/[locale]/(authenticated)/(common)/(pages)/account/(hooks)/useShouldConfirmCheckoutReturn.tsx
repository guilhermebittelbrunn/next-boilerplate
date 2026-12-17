import { wasTransactionTracked } from "@repo/analytics/events";
import { useAnalyticsMeasuring } from "@repo/analytics/events-context";
import {
    safeLocalStorage,
    shouldConfirmCheckoutReturn,
} from "@/shared/lib/checkoutAnalytics";

export function useShouldConfirmCheckoutReturn({
    returnedWithSuccess,
    sessionId,
    awaiting,
}: {
    returnedWithSuccess: boolean;
    sessionId: string | null;
    awaiting: boolean;
}): boolean {
    const measuring = useAnalyticsMeasuring();
    return (
        returnedWithSuccess &&
        sessionId !== null &&
        shouldConfirmCheckoutReturn({
            awaiting,
            measuring,
            alreadyTracked: wasTransactionTracked(
                safeLocalStorage(),
                sessionId
            ),
        })
    );
}

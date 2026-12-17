export const ANALYTICS_EVENT = {
    signUp: "sign_up",
    generateLead: "generate_lead",
    beginCheckout: "begin_checkout",
    purchase: "purchase",
} as const;

export type AnalyticsItem = {
    item_id: string;
    item_category?: string;
    price?: number;
    quantity?: number;
};

/** Google Analytics terms forbid personal data in events: no e-mail, name or id here. */
export type AnalyticsEventParams = Record<
    string,
    string | number | boolean | AnalyticsItem[]
>;

export type GtagEventCommand = (
    command: "event",
    name: string,
    params?: AnalyticsEventParams
) => void;

export type AnalyticsEventGate = {
    measuring: boolean;
    gaMeasurementId: string | null;
};

export function sendAnalyticsEvent(
    target: { gtag?: GtagEventCommand },
    gate: AnalyticsEventGate,
    name: string,
    params?: AnalyticsEventParams
): boolean {
    if (!(gate.measuring && gate.gaMeasurementId && target.gtag)) {
        return false;
    }
    target.gtag("event", name, params);
    return true;
}

const TRANSACTION_KEY_PREFIX = "analytics:transaction:";

/** Storage can throw (private mode, quota): a lost marker only risks one duplicate. */
export function wasTransactionTracked(
    storage: Pick<Storage, "getItem"> | null,
    transactionId: string
): boolean {
    if (!storage) {
        return false;
    }
    try {
        return (
            storage.getItem(`${TRANSACTION_KEY_PREFIX}${transactionId}`) !==
            null
        );
    } catch {
        return false;
    }
}

export function markTransactionTracked(
    storage: Pick<Storage, "setItem"> | null,
    transactionId: string
): void {
    try {
        storage?.setItem(`${TRANSACTION_KEY_PREFIX}${transactionId}`, "1");
    } catch {
        // Without the marker the next return from checkout may send the event once more.
    }
}

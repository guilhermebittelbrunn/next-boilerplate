export const CREDIT_ENTRY_KINDS = [
    "purchase",
    "debit",
    "reversal",
    "refund",
] as const;

export type CreditEntryKind = (typeof CREDIT_ENTRY_KINDS)[number];

export type CreditBalanceDTO = {
    /** Whole credits. Negative only after a refund of credits already spent. */
    balance: number;
    /** The balance is under the minimum this product warns about; `false` when it declares none. */
    low: boolean;
};

export type CreditEntryDTO = {
    id: string;
    kind: CreditEntryKind;
    /** Signed: positive adds to the balance, negative takes from it. */
    amount: number;
    balanceAfter: number;
    /** Stable key of the action that spent the credits; `null` outside debits and reversals. */
    reason: string | null;
    /** Checkout session of the pack, on purchase and refund entries. */
    purchaseId: string | null;
    createdAt: string;
};

export const CREDITS_INSUFFICIENT = "CREDITS_INSUFFICIENT" as const;

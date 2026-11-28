"use client";

import { useEffect, useRef, useState } from "react";

export type ActionCodeOutcome =
    | { status: "pending" }
    | { status: "success" }
    | { status: "error"; error: unknown };

export function useActionCodeOutcome(
    oobCode: string | null,
    spend: (code: string) => Promise<unknown>
): ActionCodeOutcome {
    const [outcome, setOutcome] = useState<ActionCodeOutcome>({
        status: "pending",
    });
    const spentRef = useRef(false);

    // The action code is single use, so it is spent at most once per mount even though
    // React runs effects twice in development. The result is read from the promise because
    // that double run detaches the mutation observer, which would never report the outcome.
    useEffect(() => {
        if (!oobCode || spentRef.current) {
            return;
        }
        spentRef.current = true;
        spend(oobCode).then(
            () => setOutcome({ status: "success" }),
            (error: unknown) => setOutcome({ status: "error", error })
        );
    }, [oobCode, spend]);

    return outcome;
}

"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { buttonVariants } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import { type EntityUsageDTO, PLAN_LIMIT_REACHED } from "@repo/sdk/src/types";
import { CoinsIcon } from "lucide-react";
import Link from "next/link";
import { PlanGateInvite } from "@/shared/components/ui/PlanGate";
import { withLocalePath } from "@/shared/lib/localePath";

export type EntityImportQuota = {
    /** How many records still fit the plan; `null` when nothing limits them. */
    slotsLeft: number | null;
    totalCost: number | null;
    balance: number | null;
    /** How many records the balance pays for. */
    affordable: number | null;
    overLimit: boolean;
    overBalance: boolean;
};

/**
 * What does not fit is refused by the API anyway, so a quota or balance that could not be
 * read leaves the confirmation open.
 */
export function entityImportQuota(
    rows: number,
    usage: EntityUsageDTO | undefined,
    balance: number | null
): EntityImportQuota {
    const slotsLeft =
        usage?.limit == null ? null : Math.max(0, usage.limit - usage.used);
    const creditCost = usage?.creditCost ?? null;
    const totalCost = creditCost === null ? null : creditCost * rows;
    const affordable =
        creditCost === null || balance === null
            ? null
            : Math.max(0, Math.floor(balance / creditCost));

    return {
        slotsLeft,
        totalCost,
        balance,
        affordable,
        overLimit: slotsLeft !== null && rows > slotsLeft,
        overBalance: affordable !== null && rows > affordable,
    };
}

/** Cost and balance, when records are charged and the balance covers them. */
export function entityImportCreditNote(
    { totalCost, balance, overBalance }: EntityImportQuota,
    template: string,
    locale: string
): string | null {
    if (totalCost === null || balance === null || overBalance) {
        return null;
    }
    const numberFormat = new Intl.NumberFormat(locale);
    return template
        .replace("{cost}", numberFormat.format(totalCost))
        .replace("{balance}", numberFormat.format(balance));
}

export function EntityImportQuotaNotice({
    quota,
    rows,
}: {
    quota: EntityImportQuota;
    rows: number;
}) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.entities.import.review;
    const numberFormat = new Intl.NumberFormat(locale);
    const fill = (forms: { one: string; other: string }, fit: number) =>
        (fit === 1 ? forms.one : forms.other)
            .replace("{fit}", numberFormat.format(fit))
            .replace("{total}", numberFormat.format(rows))
            .replace("{cost}", numberFormat.format(quota.totalCost ?? 0))
            .replace("{balance}", numberFormat.format(quota.balance ?? 0));

    return (
        <>
            {quota.overLimit ? (
                <div className="flex flex-col gap-2">
                    <p className="font-medium text-sm">
                        {fill(copy.limit, quota.slotsLeft ?? 0)}
                    </p>
                    <PlanGateInvite denial={PLAN_LIMIT_REACHED} />
                </div>
            ) : null}
            {quota.overBalance ? (
                <Alert>
                    <CoinsIcon />
                    <AlertTitle>{copy.creditInsufficient.title}</AlertTitle>
                    <AlertDescription>
                        <p>
                            {fill(
                                copy.creditInsufficient.description,
                                quota.affordable ?? 0
                            )}
                        </p>
                        <Link
                            className={buttonVariants({
                                size: "sm",
                                variant: "outline",
                            })}
                            href={withLocalePath(
                                locale,
                                "/account?tab=billing"
                            )}
                        >
                            {copy.buyCredits}
                        </Link>
                    </AlertDescription>
                </Alert>
            ) : null}
        </>
    );
}

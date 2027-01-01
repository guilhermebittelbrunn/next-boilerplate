"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Card, CardContent } from "@repo/design-system/components/ui/card";
import { getDictionary } from "@repo/internationalization/client";
import type { WithdrawalDTO } from "@repo/sdk/src/types";
import {
    formatPeriodEnd,
    formatPlanPrice,
} from "@repo/shared/utils/helpers/formatPlanPrice";
import type { Ref } from "react";
import { WITHDRAWAL_BADGE } from "@/shared/lib/billingStatus";
import { WithdrawalSupportLink } from "./WithdrawalSupportLink";
import { needsSupport } from "./withdrawalStatus";

type AccountWithdrawalsSectionProps = {
    withdrawals: WithdrawalDTO[];
    disabled: boolean;
    retryingTargetId: string | null;
    onRetry: (targetId: string) => void;
    titleRef: Ref<HTMLHeadingElement>;
};

export function AccountWithdrawalsSection({
    withdrawals,
    disabled,
    retryingTargetId,
    onRetry,
    titleRef,
}: AccountWithdrawalsSectionProps) {
    const { dictionary, locale } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const copy = billingCopy.withdrawals;

    if (withdrawals.length === 0) {
        return null;
    }

    return (
        <section className="flex flex-col gap-4">
            <h3
                className="font-semibold tracking-tight"
                ref={titleRef}
                tabIndex={-1}
            >
                {copy.section.title}
            </h3>
            <Card>
                <CardContent>
                    <ul className="flex flex-col divide-y divide-border">
                        {withdrawals.map((withdrawal) => {
                            const name =
                                withdrawal.name ?? billingCopy.unknownPlan;
                            const status = withdrawal.refundStatus;

                            return (
                                <li
                                    className="flex flex-col gap-2 py-4 text-sm first:pt-0 last:pb-0"
                                    key={withdrawal.targetId}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="min-w-0 font-medium [overflow-wrap:anywhere]">
                                            {name}
                                        </p>
                                        <Badge
                                            variant={WITHDRAWAL_BADGE[status]}
                                        >
                                            {copy.status[status]}
                                        </Badge>
                                    </div>
                                    <p className="text-muted-foreground tabular-nums">
                                        {formatPlanPrice(
                                            withdrawal.amount,
                                            withdrawal.currency,
                                            locale
                                        ) ?? "—"}
                                        {" · "}
                                        {copy.section.requestedOn.replace(
                                            "{date}",
                                            formatPeriodEnd(
                                                withdrawal.requestedAt,
                                                locale
                                            ) ?? "—"
                                        )}
                                    </p>
                                    <p className="max-w-prose text-pretty text-muted-foreground">
                                        {copy.hints[status]}
                                    </p>
                                    {needsSupport(status) ? (
                                        <WithdrawalSupportLink />
                                    ) : null}
                                    {status === "requested" ? (
                                        <Button
                                            aria-label={copy.section.retryLabel.replace(
                                                "{name}",
                                                name
                                            )}
                                            className="w-fit"
                                            disabled={disabled}
                                            loading={
                                                retryingTargetId ===
                                                withdrawal.targetId
                                            }
                                            onClick={() =>
                                                onRetry(withdrawal.targetId)
                                            }
                                            size="sm"
                                            type="button"
                                            variant="outline"
                                        >
                                            {copy.section.retry}
                                        </Button>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                </CardContent>
            </Card>
        </section>
    );
}

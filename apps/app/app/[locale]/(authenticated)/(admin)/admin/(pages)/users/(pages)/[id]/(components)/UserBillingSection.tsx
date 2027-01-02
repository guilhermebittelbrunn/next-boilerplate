"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { buttonVariants } from "@repo/design-system/components/ui/button";
import {
    Table,
    type TableColumn,
} from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import {
    LIVE_SUBSCRIPTION_STATUSES,
    type UserOverviewBillingDTO,
    type UserOverviewPurchaseDTO,
    type UserOverviewSubscriptionDTO,
} from "@repo/sdk/src/types";
import {
    describePlanPrice,
    formatPlanPrice,
} from "@repo/shared/utils/helpers/formatPlanPrice";
import { ExternalLinkIcon } from "lucide-react";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import {
    PURCHASE_STATUS_BADGE,
    subscriptionBadgeVariant,
    WITHDRAWAL_BADGE,
} from "@/shared/lib/billingStatus";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { UserOverviewField } from "./UserOverviewField";

type PurchaseRow = UserOverviewPurchaseDTO & Record<string, unknown>;

/** A subscription that is over has no next date: "renews on" would be false. */
function periodOf(subscription: UserOverviewSubscriptionDTO) {
    if (!LIVE_SUBSCRIPTION_STATUSES.includes(subscription.status)) {
        return null;
    }
    const inTrial =
        subscription.status === "trialing" &&
        !subscription.cancelAtPeriodEnd &&
        subscription.trialEnd;
    if (inTrial) {
        return { key: "trialEndsOn" as const, date: inTrial };
    }
    if (!subscription.currentPeriodEnd) {
        return null;
    }
    return {
        key: subscription.cancelAtPeriodEnd
            ? ("endsOn" as const)
            : ("renewsOn" as const),
        date: subscription.currentPeriodEnd,
    };
}

function SubscriptionSummary({
    subscription,
}: {
    subscription: UserOverviewSubscriptionDTO;
}) {
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const price = describePlanPrice(billingCopy, subscription, locale);
    const period = periodOf(subscription);

    return (
        <div className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                    {subscription.planName ?? billingCopy.unknownPlan}
                </span>
                <Badge variant={subscriptionBadgeVariant(subscription.status)}>
                    {billingCopy.status[subscription.status]}
                </Badge>
                {subscription.refundStatus ? (
                    <Badge
                        variant={WITHDRAWAL_BADGE[subscription.refundStatus]}
                    >
                        {
                            billingCopy.withdrawals.status[
                                subscription.refundStatus
                            ]
                        }
                    </Badge>
                ) : null}
            </span>
            {price ? <span className="tabular-nums">{price}</span> : null}
            {period ? (
                <span className="text-muted-foreground tabular-nums">
                    {billingCopy[period.key].replace(
                        "{date}",
                        formatDateTime(period.date)
                    )}
                </span>
            ) : null}
        </div>
    );
}

export function UserBillingSection({
    billing,
}: {
    billing: UserOverviewBillingDTO;
}) {
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const copy = dictionary.apps.app.pages.admin.users.overview.billing;
    const accountCopy = dictionary.apps.app.pages.common.account.billing;
    const purchasesCopy = accountCopy.purchases;

    const columns: TableColumn<PurchaseRow>[] = [
        {
            title: purchasesCopy.columns.product,
            dataIndex: "productName",
            render: (_value, purchase) => (
                <span className="block min-w-40 max-w-xs [overflow-wrap:anywhere]">
                    {purchase.productName}
                </span>
            ),
        },
        {
            title: purchasesCopy.columns.amount,
            dataIndex: "amountTotal",
            align: "right",
            className: "whitespace-nowrap",
            render: (_value, purchase) =>
                formatPlanPrice(
                    purchase.amountTotal,
                    purchase.currency,
                    locale
                ) ?? "—",
        },
        {
            title: purchasesCopy.columns.date,
            dataIndex: "createdAt",
            className: "whitespace-nowrap",
            render: (_value, purchase) => formatDateTime(purchase.createdAt),
        },
        {
            title: purchasesCopy.columns.status,
            dataIndex: "status",
            render: (_value, purchase) =>
                purchase.refundStatus ? (
                    <Badge variant={WITHDRAWAL_BADGE[purchase.refundStatus]}>
                        {accountCopy.withdrawals.status[purchase.refundStatus]}
                    </Badge>
                ) : (
                    <Badge variant={PURCHASE_STATUS_BADGE[purchase.status]}>
                        {purchasesCopy.status[purchase.status]}
                    </Badge>
                ),
        },
    ];

    return (
        <SettingsSection headingLevel={2} title={copy.title}>
            <dl className="grid gap-4 sm:grid-cols-2">
                <UserOverviewField label={copy.subscription}>
                    {billing.subscription ? (
                        <SubscriptionSummary
                            subscription={billing.subscription}
                        />
                    ) : (
                        copy.noSubscription
                    )}
                </UserOverviewField>
                <UserOverviewField label={accountCopy.credits.balanceLabel}>
                    <span
                        className={
                            billing.creditBalance < 0
                                ? "text-destructive tabular-nums"
                                : "tabular-nums"
                        }
                    >
                        {new Intl.NumberFormat(locale).format(
                            billing.creditBalance
                        )}
                    </span>
                </UserOverviewField>
            </dl>
            {billing.paymentPending ? (
                <p className="text-muted-foreground text-sm">
                    {copy.paymentPending}
                </p>
            ) : null}
            {billing.purchases.length > 0 ? (
                <div className="flex min-w-0 flex-col gap-2">
                    <h3 className="font-medium text-sm">{copy.purchases}</h3>
                    {billing.purchasesTruncated ? (
                        <p className="text-muted-foreground text-sm">
                            {copy.purchasesTruncated.replace(
                                "{count}",
                                String(billing.purchases.length)
                            )}
                        </p>
                    ) : null}
                    <Table<PurchaseRow>
                        columns={columns}
                        dataSource={billing.purchases as PurchaseRow[]}
                        pagination={false}
                        rowKey="id"
                        variant="flush"
                    />
                </div>
            ) : null}
            {billing.stripeCustomerUrl ? (
                <a
                    className={buttonVariants({
                        variant: "outline",
                        className: "self-start",
                    })}
                    href={billing.stripeCustomerUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                >
                    {copy.openStripe}
                    <ExternalLinkIcon aria-hidden="true" />
                    <span className="sr-only">
                        {` ${dictionary.apps.app.shared.siteLink.opensInNewTab}`}
                    </span>
                </a>
            ) : null}
        </SettingsSection>
    );
}

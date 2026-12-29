"use client";

import {
    Alert,
    AlertDescription,
} from "@repo/design-system/components/ui/alert";
import { Badge } from "@repo/design-system/components/ui/badge";
import {
    Table,
    type TableColumn,
} from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type {
    PurchaseDTO,
    PurchaseStatus,
    WithdrawalsDTO,
} from "@repo/sdk/src/types";
import {
    formatPeriodEnd,
    formatPlanPrice,
} from "@repo/shared/utils/helpers/formatPlanPrice";
import { useSearchParams } from "next/navigation";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { useConfirmCheckoutSession } from "../(hooks)/useConfirmCheckoutSession";
import { useListOneTimeProducts } from "../(hooks)/useListOneTimeProducts";
import { useListPurchases } from "../(hooks)/useListPurchases";
import { usePaymentsMutations } from "../(hooks)/usePaymentsMutations";
import { usePurchaseConfirmation } from "../(hooks)/usePurchaseConfirmation";
import { useShouldConfirmCheckoutReturn } from "../(hooks)/useShouldConfirmCheckoutReturn";
import { BillingProductCard } from "./BillingProductCard";
import { type SelectWithdrawal, WithdrawalButton } from "./WithdrawalButton";
import { WITHDRAWAL_BADGE } from "./withdrawalStatus";

const STATUS_BADGE: Record<
    PurchaseStatus,
    "success" | "secondary" | "destructive"
> = {
    paid: "success",
    pending: "secondary",
    failed: "destructive",
    refunded: "destructive",
};

type PurchaseRow = PurchaseDTO & Record<string, unknown>;

type PurchasesCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["apps"]["app"]["pages"]["common"]["account"]["billing"]["purchases"];

type WithdrawCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["apps"]["app"]["pages"]["common"]["account"]["billing"]["withdrawals"];

function PurchaseNotice({
    outcome,
    purchasesCopy,
}: {
    outcome: string | null;
    purchasesCopy: PurchasesCopy;
}) {
    if (outcome !== "success" && outcome !== "canceled") {
        return null;
    }
    return (
        <Alert>
            <AlertDescription>
                {outcome === "success"
                    ? purchasesCopy.notice.success
                    : purchasesCopy.notice.canceled}
            </AlertDescription>
        </Alert>
    );
}

type RowWithdrawals = {
    withdrawals: WithdrawalsDTO | undefined;
    withdrawCopy: WithdrawCopy;
    disabled: boolean;
    onWithdraw: SelectWithdrawal;
};

function purchaseColumns(
    purchasesCopy: PurchasesCopy,
    locale: string,
    { withdrawals, withdrawCopy, disabled, onWithdraw }: RowWithdrawals
): TableColumn<PurchaseRow>[] {
    return [
        {
            title: purchasesCopy.columns.product,
            dataIndex: "productName",
            render: (_value, purchase) => {
                const option = withdrawals?.options.find(
                    (item) => item.targetId === purchase.id
                );
                if (!option) {
                    return purchase.productName;
                }
                return (
                    <div className="flex max-w-64 flex-col items-start gap-1 whitespace-normal">
                        <span className="[overflow-wrap:anywhere]">
                            {purchase.productName}
                        </span>
                        <span className="text-muted-foreground text-xs">
                            {withdrawCopy.availableUntil.replace(
                                "{date}",
                                formatPeriodEnd(option.lastDay, locale) ?? "—"
                            )}
                        </span>
                        <WithdrawalButton
                            disabled={disabled}
                            name={purchase.productName}
                            onSelect={onWithdraw}
                            option={option}
                            variant="outline"
                        />
                    </div>
                );
            },
        },
        {
            title: purchasesCopy.columns.amount,
            dataIndex: "amountTotal",
            align: "right",
            className: "tabular-nums",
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
            className: "tabular-nums",
            render: (_value, purchase) =>
                formatPeriodEnd(purchase.createdAt, locale) ?? "—",
        },
        {
            title: purchasesCopy.columns.status,
            dataIndex: "status",
            render: (_value, purchase) => {
                // A purchase given back is already `refunded` while the money may not be.
                const withdrawal = withdrawals?.withdrawals.find(
                    (item) => item.targetId === purchase.id
                );
                return withdrawal ? (
                    <Badge variant={WITHDRAWAL_BADGE[withdrawal.refundStatus]}>
                        {withdrawCopy.status[withdrawal.refundStatus]}
                    </Badge>
                ) : (
                    <Badge variant={STATUS_BADGE[purchase.status]}>
                        {purchasesCopy.status[purchase.status]}
                    </Badge>
                );
            },
        },
    ];
}

type PurchaseHistoryProps = {
    purchases: PurchaseDTO[];
    purchasesCopy: PurchasesCopy;
    locale: string;
    failed: boolean;
    loadError: string;
    refreshing: boolean;
    onRefresh: () => void;
    rowWithdrawals: RowWithdrawals;
};

function PurchaseHistory({
    purchases,
    purchasesCopy,
    locale,
    failed,
    loadError,
    refreshing,
    onRefresh,
    rowWithdrawals,
}: PurchaseHistoryProps) {
    return (
        <div className="flex flex-col gap-2">
            <h4 className="font-medium text-sm">
                {purchasesCopy.historyTitle}
            </h4>
            {failed ? (
                <LoadErrorState
                    message={loadError}
                    onRetry={onRefresh}
                    retrying={refreshing}
                />
            ) : (
                <Table<PurchaseRow>
                    columns={purchaseColumns(
                        purchasesCopy,
                        locale,
                        rowWithdrawals
                    )}
                    dataSource={purchases as PurchaseRow[]}
                    onRefresh={onRefresh}
                    pagination={false}
                    refreshLoading={refreshing}
                    rowKey="id"
                />
            )}
        </div>
    );
}

type AccountPurchasesSectionProps = {
    /** Products already bought and not refunded; buying them again is refused. */
    ownedProductIds: string[];
    disabled: boolean;
    /** False while an admin impersonates: the return is not confirmed on their behalf. */
    canConfirm: boolean;
    withdrawals: WithdrawalsDTO | undefined;
    /** Apart from `disabled`: another payment still clearing does not hold the deadline. */
    withdrawDisabled?: boolean;
    onWithdraw: SelectWithdrawal;
};

/**
 * Renders nothing for a fork that sells no one-off product and for someone who never
 * bought one, so the billing tab stays exactly what it was without them.
 */
export function AccountPurchasesSection({
    ownedProductIds,
    disabled,
    canConfirm,
    withdrawals,
    withdrawDisabled = disabled,
    onWithdraw,
}: AccountPurchasesSectionProps) {
    const { dictionary, locale } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const purchasesCopy = billingCopy.purchases;
    const searchParams = useSearchParams();
    const purchaseOutcome = searchParams.get("purchase");
    const returnedSessionId = searchParams.get("session_id");

    const products = useListOneTimeProducts(locale);
    const purchases = useListPurchases();
    const { purchaseMutation } = usePaymentsMutations();

    const purchaseList = purchases.data ?? [];
    const awaitingPurchase =
        purchaseOutcome === "success" &&
        Boolean(returnedSessionId) &&
        !purchaseList.some((purchase) => purchase.id === returnedSessionId);

    const confirmable = useShouldConfirmCheckoutReturn({
        returnedWithSuccess: purchaseOutcome === "success",
        sessionId: returnedSessionId,
        awaiting: awaitingPurchase,
    });

    usePurchaseConfirmation(awaitingPurchase);
    useConfirmCheckoutSession(
        returnedSessionId,
        confirmable && canConfirm && !purchases.isLoading
    );

    const productList = products.data?.enabled
        ? products.data.products.filter((product) => product.credits === null)
        : [];
    const loading = products.isLoading || purchases.isLoading;
    const hasContent = productList.length > 0 || purchaseList.length > 0;

    const notice = (
        <PurchaseNotice
            outcome={purchaseOutcome}
            purchasesCopy={purchasesCopy}
        />
    );

    if (loading || !hasContent) {
        return notice;
    }

    // Stays locked until the page is gone: success is a full navigation to Stripe.
    const redirecting =
        purchaseMutation.isPending || purchaseMutation.isSuccess;
    const redirectingPriceId = redirecting
        ? (purchaseMutation.variables?.priceId ?? null)
        : null;

    return (
        <section className="flex flex-col gap-4">
            {notice}
            <h3 className="font-semibold tracking-tight">
                {purchasesCopy.title}
            </h3>
            {products.isError ? (
                <p className="text-muted-foreground text-sm">
                    {purchasesCopy.catalogLoadError}
                </p>
            ) : null}
            {productList.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2">
                    {productList.map((product) => (
                        <BillingProductCard
                            disabled={disabled || redirecting}
                            key={product.priceId}
                            loading={redirectingPriceId === product.priceId}
                            onBuy={(priceId) =>
                                purchaseMutation.mutate({ priceId })
                            }
                            owned={ownedProductIds.includes(product.productId)}
                            product={product}
                        />
                    ))}
                </div>
            ) : null}
            {purchaseList.length > 0 || purchases.isError ? (
                <PurchaseHistory
                    failed={purchases.isError}
                    loadError={purchasesCopy.historyLoadError}
                    locale={locale}
                    onRefresh={purchases.refresh}
                    purchases={purchaseList}
                    purchasesCopy={purchasesCopy}
                    refreshing={purchases.isFetching}
                    rowWithdrawals={{
                        withdrawals,
                        withdrawCopy: billingCopy.withdrawals,
                        disabled: withdrawDisabled,
                        onWithdraw,
                    }}
                />
            ) : null}
        </section>
    );
}

"use client";

import {
    Table,
    type TableColumn,
} from "@repo/design-system/components/ui/table";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import type { CreditEntryDTO } from "@repo/sdk/src/types";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useFindCreditBalance } from "../(hooks)/useFindCreditBalance";
import { useListCreditEntries } from "../(hooks)/useListCreditEntries";
import { useListOneTimeProducts } from "../(hooks)/useListOneTimeProducts";
import { usePaymentsMutations } from "../(hooks)/usePaymentsMutations";
import { BillingProductCard } from "./BillingProductCard";

type CreditEntryRow = CreditEntryDTO & Record<string, unknown>;

type CreditsCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["apps"]["app"]["pages"]["common"]["account"]["billing"]["credits"];

function entryDescription(
    entry: CreditEntryDTO,
    creditsCopy: CreditsCopy
): string {
    const kindLabel = creditsCopy.kinds[entry.kind] ?? creditsCopy.kinds.debit;
    const reasonLabel = entry.reason
        ? (creditsCopy.reasons as Record<string, string>)[entry.reason]
        : undefined;
    return reasonLabel ? `${kindLabel}: ${reasonLabel}` : kindLabel;
}

function entryColumns(
    creditsCopy: CreditsCopy,
    locale: string,
    formatDateTime: (value: string) => string
): TableColumn<CreditEntryRow>[] {
    const signed = new Intl.NumberFormat(locale, { signDisplay: "exceptZero" });
    const plain = new Intl.NumberFormat(locale);
    return [
        {
            title: creditsCopy.columns.date,
            dataIndex: "createdAt",
            className: "whitespace-nowrap text-muted-foreground tabular-nums",
            render: (_value, entry) => formatDateTime(entry.createdAt),
        },
        {
            title: creditsCopy.columns.description,
            dataIndex: "kind",
            className: "min-w-40 break-words",
            render: (_value, entry) => entryDescription(entry, creditsCopy),
        },
        {
            title: creditsCopy.columns.amount,
            dataIndex: "amount",
            align: "right",
            className: "whitespace-nowrap tabular-nums",
            render: (_value, entry) => signed.format(entry.amount),
        },
        {
            title: creditsCopy.columns.balanceAfter,
            dataIndex: "balanceAfter",
            align: "right",
            className: "whitespace-nowrap text-muted-foreground tabular-nums",
            render: (_value, entry) => plain.format(entry.balanceAfter),
        },
    ];
}

function CreditBalance({
    balance,
    low,
    failed,
    retrying,
    onRetry,
    creditsCopy,
    locale,
}: {
    balance: number;
    low: boolean;
    failed: boolean;
    retrying: boolean;
    onRetry: () => void;
    creditsCopy: CreditsCopy;
    locale: string;
}) {
    if (failed) {
        return (
            <LoadErrorState
                message={creditsCopy.balanceLoadError}
                onRetry={onRetry}
                retrying={retrying}
            />
        );
    }
    const negative = balance < 0;
    return (
        <div className="flex flex-col gap-1">
            <p className="text-muted-foreground text-sm">
                {creditsCopy.balanceLabel}
            </p>
            <p
                aria-live="polite"
                className={cn(
                    "break-words font-semibold text-4xl tabular-nums tracking-tight",
                    negative && "text-destructive"
                )}
            >
                {new Intl.NumberFormat(locale).format(balance)}
            </p>
            {negative ? (
                <p className="max-w-[65ch] text-pretty text-destructive text-sm">
                    {creditsCopy.negativeHint}
                </p>
            ) : null}
            {low && !negative ? (
                <p className="max-w-[65ch] text-pretty text-sm text-warning">
                    {creditsCopy.lowHint}
                </p>
            ) : null}
        </div>
    );
}

type AccountCreditsSectionProps = {
    disabled: boolean;
};

/**
 * Renders nothing for a fork that sells no credit pack and for someone who never held
 * credits, so the billing tab stays exactly what it was without them.
 */
export function AccountCreditsSection({
    disabled,
}: AccountCreditsSectionProps) {
    const { dictionary, locale } = getDictionary();
    const creditsCopy =
        dictionary.apps.app.pages.common.account.billing.credits;
    const formatDateTime = useFormatDisplayDateTime();

    const products = useListOneTimeProducts(locale);
    const balance = useFindCreditBalance();
    const entries = useListCreditEntries();
    const { purchaseMutation } = usePaymentsMutations();

    const packs = products.data?.enabled
        ? products.data.products.filter((product) => product.credits !== null)
        : [];
    const balanceValue = balance.data?.balance ?? 0;
    const loading =
        products.isLoading || balance.isLoading || entries.isLoading;
    const hasContent =
        packs.length > 0 || balanceValue !== 0 || entries.data.length > 0;

    if (loading || !hasContent) {
        return null;
    }

    // Stays locked until the page is gone: success is a full navigation to Stripe.
    const redirecting =
        purchaseMutation.isPending || purchaseMutation.isSuccess;
    const redirectingPriceId = redirecting
        ? (purchaseMutation.variables?.priceId ?? null)
        : null;

    return (
        <section className="flex flex-col gap-4">
            <h3 className="font-semibold tracking-tight">
                {creditsCopy.title}
            </h3>
            <CreditBalance
                balance={balanceValue}
                creditsCopy={creditsCopy}
                failed={balance.isError}
                locale={locale}
                low={
                    Boolean(balance.data?.low) &&
                    // Someone who never held credits is not running out of them.
                    (balanceValue !== 0 || entries.data.length > 0)
                }
                onRetry={() => balance.refetch()}
                retrying={balance.isFetching}
            />
            {packs.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2">
                    {packs.map((product) => (
                        <BillingProductCard
                            disabled={disabled || redirecting}
                            key={product.priceId}
                            loading={redirectingPriceId === product.priceId}
                            onBuy={(priceId) =>
                                purchaseMutation.mutate({ priceId })
                            }
                            owned={false}
                            product={product}
                        />
                    ))}
                </div>
            ) : null}
            <div className="flex flex-col gap-2">
                <h4 className="font-medium text-sm">
                    {creditsCopy.historyTitle}
                </h4>
                {entries.isError ? (
                    <LoadErrorState
                        message={creditsCopy.historyLoadError}
                        onRetry={() => entries.refetch()}
                        retrying={entries.isFetching}
                    />
                ) : (
                    <Table<CreditEntryRow>
                        columns={entryColumns(
                            creditsCopy,
                            locale,
                            formatDateTime
                        )}
                        dataSource={entries.data as CreditEntryRow[]}
                        hasMore={entries.hasNextPage}
                        loadMoreLoading={entries.isFetchingNextPage}
                        locale={{ emptyText: creditsCopy.historyEmpty }}
                        onLoadMore={() => entries.fetchNextPage()}
                        onRefresh={() => {
                            balance.refetch();
                            entries.refetch();
                        }}
                        pagination={false}
                        refreshLoading={entries.isFetching}
                        rowKey="id"
                    />
                )}
            </div>
        </section>
    );
}

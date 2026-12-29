"use client";

import {
    Alert,
    AlertDescription,
} from "@repo/design-system/components/ui/alert";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@repo/design-system/components/ui/card";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { getDictionary } from "@repo/internationalization/client";
import {
    type AccountDTO,
    isCheckoutPaymentPending,
    isCheckoutPaymentRecentlyFailed,
    LIVE_SUBSCRIPTION_STATUSES,
    type PlanDTO,
    type SubscriptionStateDTO,
    type SubscriptionStatus,
    type WithdrawalOptionDTO,
    type WithdrawalsDTO,
} from "@repo/sdk/src/types";
import {
    describePlanPrice,
    formatPeriodEnd,
    formatPlanPrice,
} from "@repo/shared/utils/helpers/formatPlanPrice";
import { useSearchParams } from "next/navigation";
import { type Ref, useRef, useState } from "react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useCheckoutConfirmation } from "../(hooks)/useCheckoutConfirmation";
import { useConfirmCheckoutSession } from "../(hooks)/useConfirmCheckoutSession";
import { useListPlans } from "../(hooks)/useListPlans";
import { useListWithdrawals } from "../(hooks)/useListWithdrawals";
import {
    useIsPurchaseRedirecting,
    usePaymentsMutations,
} from "../(hooks)/usePaymentsMutations";
import { useShouldConfirmCheckoutReturn } from "../(hooks)/useShouldConfirmCheckoutReturn";
import { useWithdrawalMutation } from "../(hooks)/useWithdrawalMutation";
import { AccountBillingPlaceholder } from "./AccountBillingPlaceholder";
import { AccountCreditsSection } from "./AccountCreditsSection";
import { AccountPurchasesSection } from "./AccountPurchasesSection";
import { AccountWithdrawalsSection } from "./AccountWithdrawalsSection";
import { BillingPlanCard, type PlanEmphasis } from "./BillingPlanCard";
import { type SelectWithdrawal, WithdrawalButton } from "./WithdrawalButton";
import { WithdrawalDialog } from "./WithdrawalDialog";

const PAYMENT_ISSUE_STATUSES: readonly SubscriptionStatus[] = [
    "past_due",
    "unpaid",
];

const isLive = (
    subscription: SubscriptionStateDTO | null
): subscription is SubscriptionStateDTO =>
    subscription !== null &&
    LIVE_SUBSCRIPTION_STATUSES.includes(subscription.status);

const badgeVariantFor = (status: SubscriptionStatus) => {
    if (PAYMENT_ISSUE_STATUSES.includes(status)) {
        return "destructive" as const;
    }
    return status === "active" || status === "trialing"
        ? ("success" as const)
        : ("secondary" as const);
};

type BillingCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["apps"]["app"]["pages"]["common"]["account"]["billing"];

function CheckoutNotice({
    outcome,
    confirmed,
    paymentPending,
    billingCopy,
}: {
    outcome: string | null;
    confirmed: boolean;
    paymentPending: boolean;
    billingCopy: BillingCopy;
}) {
    if (outcome === "canceled") {
        return (
            <Alert>
                <AlertDescription>
                    {billingCopy.checkoutCanceled}
                </AlertDescription>
            </Alert>
        );
    }

    if (outcome !== "success") {
        return null;
    }

    let message = billingCopy.checkoutPending;
    if (confirmed) {
        message = billingCopy.checkoutConfirmed;
    } else if (paymentPending) {
        message = billingCopy.checkoutPaymentPending;
    }

    return (
        <Alert>
            <AlertDescription>{message}</AlertDescription>
        </Alert>
    );
}

/**
 * A subscription charged in another currency may arrive without its amount; the catalog
 * carries every currency the plan is sold in.
 */
function priceOfSubscription(
    subscription: SubscriptionStateDTO,
    plans: PlanDTO[]
): SubscriptionStateDTO {
    if (subscription.unitAmount !== null) {
        return subscription;
    }
    const option = plans
        .find((plan) => plan.priceId === subscription.priceId)
        ?.currencyOptions?.find(
            (entry) => entry.currency === subscription.currency
        );
    return option
        ? { ...subscription, unitAmount: option.unitAmount }
        : subscription;
}

type CurrentPlanCardProps = {
    subscription: SubscriptionStateDTO;
    plans: PlanDTO[];
    paymentPending: boolean;
    disabled: boolean;
    loading: boolean;
    onManage: () => void;
    withdrawal: WithdrawalOptionDTO | undefined;
    onWithdraw: SelectWithdrawal;
};

function CurrentPlanCard({
    subscription,
    plans,
    paymentPending,
    disabled,
    loading,
    onManage,
    withdrawal,
    onWithdraw,
}: CurrentPlanCardProps) {
    const { dictionary, locale } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;

    const planName =
        plans.find((plan) => plan.priceId === subscription.priceId)?.name ??
        billingCopy.unknownPlan;
    const priceLabel = describePlanPrice(
        billingCopy,
        priceOfSubscription(subscription, plans),
        locale
    );
    const inTrial =
        subscription.status === "trialing" &&
        Boolean(subscription.trialEnd) &&
        !subscription.cancelAtPeriodEnd;
    const periodDate = inTrial
        ? subscription.trialEnd
        : subscription.currentPeriodEnd;
    const periodEnd = periodDate ? formatPeriodEnd(periodDate, locale) : null;
    let periodTemplate = billingCopy.renewsOn;
    if (inTrial) {
        periodTemplate = billingCopy.trialEndsOn;
    } else if (subscription.cancelAtPeriodEnd) {
        periodTemplate = billingCopy.endsOn;
    }

    return (
        <Card>
            <CardHeader>
                <CardDescription>{billingCopy.currentPlan}</CardDescription>
                <CardTitle>
                    <h3>{planName}</h3>
                </CardTitle>
                <CardAction>
                    <Badge variant={badgeVariantFor(subscription.status)}>
                        {billingCopy.status[subscription.status]}
                    </Badge>
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
                {priceLabel ? (
                    <p className="font-semibold text-2xl tabular-nums tracking-tight">
                        {priceLabel}
                    </p>
                ) : null}
                {periodEnd ? (
                    <p className="text-muted-foreground tabular-nums">
                        {periodTemplate.replace("{date}", periodEnd)}
                    </p>
                ) : null}
                {PAYMENT_ISSUE_STATUSES.includes(subscription.status) ? (
                    <p className="text-destructive">
                        {billingCopy.pastDueHint}
                    </p>
                ) : null}
                {paymentPending ? (
                    <p className="text-muted-foreground">
                        {billingCopy.paymentPendingHint}
                    </p>
                ) : null}
                {withdrawal ? (
                    <p className="text-pretty text-muted-foreground">
                        {billingCopy.withdrawals.planAvailableUntil
                            .replace(
                                "{date}",
                                formatPeriodEnd(withdrawal.lastDay, locale) ??
                                    "—"
                            )
                            .replace(
                                "{amount}",
                                formatPlanPrice(
                                    withdrawal.amount,
                                    withdrawal.currency,
                                    locale
                                ) ?? "—"
                            )}
                    </p>
                ) : null}
            </CardContent>
            <CardFooter className="flex-wrap gap-2 border-border border-t pt-6">
                <Button
                    disabled={disabled}
                    loading={loading}
                    onClick={onManage}
                    type="button"
                    variant="outline"
                >
                    {billingCopy.manage}
                </Button>
                {withdrawal ? (
                    <WithdrawalButton
                        disabled={disabled}
                        name={planName}
                        onSelect={onWithdraw}
                        option={withdrawal}
                        variant="ghost"
                    />
                ) : null}
            </CardFooter>
        </Card>
    );
}

type PendingPaymentCardProps = {
    canOpenPortal: boolean;
    disabled: boolean;
    loading: boolean;
    onOpenPortal: () => void;
};

function PendingPaymentCard({
    canOpenPortal,
    disabled,
    loading,
    onOpenPortal,
}: PendingPaymentCardProps) {
    const { dictionary } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h3>{billingCopy.pendingPaymentTitle}</h3>
                </CardTitle>
                <CardAction>
                    <Badge variant="secondary">
                        {billingCopy.pendingPaymentBadge}
                    </Badge>
                </CardAction>
            </CardHeader>
            <CardContent className="text-sm">
                <p className="max-w-prose text-pretty">
                    {billingCopy.pendingPaymentDescription}
                </p>
            </CardContent>
            {canOpenPortal ? (
                <CardFooter className="border-border border-t pt-6">
                    <Button
                        disabled={disabled}
                        loading={loading}
                        onClick={onOpenPortal}
                        type="button"
                        variant="outline"
                    >
                        {billingCopy.pendingPaymentAction}
                    </Button>
                </CardFooter>
            ) : null}
        </Card>
    );
}

type PlanListProps = {
    plans: PlanDTO[];
    highlightedPriceId: string | null;
    loadFailed: boolean;
    disabled: boolean;
    redirectingPriceId: string | null;
    onSubscribe: (priceId: string) => void;
};

function PlanList({
    plans,
    highlightedPriceId,
    loadFailed,
    disabled,
    redirectingPriceId,
    onSubscribe,
}: PlanListProps) {
    const { dictionary } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;

    const hasHighlight = plans.some(
        (plan) => plan.priceId === highlightedPriceId
    );
    const planEmphasis = (priceId: string): PlanEmphasis => {
        if (!hasHighlight) {
            return "neutral";
        }
        return priceId === highlightedPriceId ? "chosen" : "muted";
    };

    let emptyMessage: string | null = null;
    if (loadFailed) {
        emptyMessage = billingCopy.loadError;
    } else if (plans.length === 0) {
        emptyMessage = billingCopy.noPlans;
    }

    return (
        <section className="flex flex-col gap-4">
            <h3 className="font-semibold tracking-tight">
                {billingCopy.plansTitle}
            </h3>
            {emptyMessage ? (
                <p className="text-muted-foreground text-sm">{emptyMessage}</p>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {plans.map((plan) => (
                        <BillingPlanCard
                            disabled={disabled}
                            emphasis={planEmphasis(plan.priceId)}
                            key={plan.priceId}
                            loading={redirectingPriceId === plan.priceId}
                            onSubscribe={onSubscribe}
                            plan={plan}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

function BillingSkeleton() {
    return (
        <div className="flex w-full flex-col gap-4">
            <Skeleton className="h-5 w-40" />
            <div className="grid gap-4 md:grid-cols-2">
                <Skeleton className="h-64 w-full rounded-xl" />
                <Skeleton className="h-64 w-full rounded-xl" />
            </div>
        </div>
    );
}

/**
 * A Boleto or Pix that is still clearing counts as pending whether the session event or
 * only the `incomplete` subscription arrived first.
 */
function billingStateOf(
    account: AccountDTO | undefined,
    checkoutOutcome: string | null
) {
    const subscription = account?.subscription ?? null;
    const liveSubscription = isLive(subscription) ? subscription : null;
    const now = new Date();
    const paymentPending =
        isCheckoutPaymentPending(account?.checkoutPayment, now) ||
        subscription?.status === "incomplete";

    return {
        liveSubscription,
        paymentPending,
        showPendingCard: liveSubscription === null && paymentPending,
        showPlans: liveSubscription === null && !paymentPending,
        paymentFailed:
            liveSubscription === null &&
            !paymentPending &&
            isCheckoutPaymentRecentlyFailed(account?.checkoutPayment, now),
        // Back from a paid checkout, the subscription is only known once the webhook
        // lands. Until then a second checkout would open a second subscription and bill
        // twice. A payment that clears later ends the wait once it is known to be pending.
        awaitingConfirmation:
            checkoutOutcome === "success" &&
            liveSubscription === null &&
            !paymentPending,
    };
}

function useCheckoutReturn({
    awaiting,
    accountLoaded,
    canConfirm,
    checkoutOutcome,
    sessionId,
}: {
    awaiting: boolean;
    accountLoaded: boolean;
    canConfirm: boolean;
    checkoutOutcome: string | null;
    sessionId: string | null;
}) {
    useCheckoutConfirmation(awaiting);
    const confirmable = useShouldConfirmCheckoutReturn({
        returnedWithSuccess: checkoutOutcome === "success",
        sessionId,
        awaiting,
    });
    useConfirmCheckoutSession(
        sessionId,
        confirmable && accountLoaded && canConfirm
    );
}

/** A pending payment holds the account's only slot, so buying waits for it like subscribing. */
function PurchasesSlot({
    account,
    actionsDisabled,
    canConfirm,
    paymentPending,
    withdrawals,
    onWithdraw,
}: {
    account: AccountDTO | undefined;
    actionsDisabled: boolean;
    canConfirm: boolean;
    paymentPending: boolean;
    withdrawals: WithdrawalsDTO | undefined;
    onWithdraw: SelectWithdrawal;
}) {
    return (
        <>
            <AccountCreditsSection
                disabled={actionsDisabled || paymentPending}
            />
            <AccountPurchasesSection
                canConfirm={canConfirm}
                disabled={actionsDisabled || paymentPending}
                onWithdraw={onWithdraw}
                ownedProductIds={account?.purchaseAccess?.productIds ?? []}
                withdrawals={withdrawals}
                withdrawDisabled={actionsDisabled}
            />
        </>
    );
}

type AccountBillingPanelProps = {
    account: AccountDTO | undefined;
};

/**
 * One dialog for every "withdraw" button, mounted outside the row that the request removes,
 * and the places focus goes back to when it closes.
 */
function useWithdrawalDialog() {
    const mutation = useWithdrawalMutation();
    const [selection, setSelection] = useState<{
        option: WithdrawalOptionDTO;
        name: string;
    } | null>(null);
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLElement | null>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const acceptedRef = useRef(false);

    const select: SelectWithdrawal = (option, name, trigger) => {
        triggerRef.current = trigger;
        acceptedRef.current = false;
        setSelection({ option, name });
        setOpen(true);
    };

    const confirm = (targetId: string) =>
        mutation.mutate(targetId, {
            onSuccess: () => {
                acceptedRef.current = true;
            },
            onSettled: () => setOpen(false),
        });

    const restoreFocus = () => {
        const trigger = triggerRef.current;
        const target =
            (acceptedRef.current ? titleRef.current : null) ??
            (trigger?.isConnected ? trigger : panelRef.current);
        target?.focus();
    };

    return {
        select,
        titleRef,
        panelRef,
        retry: (targetId: string) => mutation.mutate(targetId),
        retryingTargetId: mutation.isPending
            ? (mutation.variables ?? null)
            : null,
        dialog: (
            <WithdrawalDialog
                name={selection?.name ?? ""}
                onClose={() => setOpen(false)}
                onConfirm={confirm}
                onRestoreFocus={restoreFocus}
                open={open}
                option={selection?.option ?? null}
                pending={mutation.isPending}
            />
        ),
    };
}

/** Past requests, plus what to say when the list or the subscription check fails. */
function WithdrawalsSlot({
    query,
    disabled,
    retryingTargetId,
    onRetry,
    titleRef,
}: {
    query: ReturnType<typeof useListWithdrawals>;
    disabled: boolean;
    retryingTargetId: string | null;
    onRetry: (targetId: string) => void;
    titleRef: Ref<HTMLHeadingElement>;
}) {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;

    if (query.isError && !query.data) {
        return (
            <LoadErrorState
                message={copy.loadError}
                onRetry={() => query.refetch()}
                retrying={query.isFetching}
            />
        );
    }

    return (
        <>
            {query.data?.subscriptionCheckFailed ? (
                <Alert>
                    <AlertDescription className="flex flex-col items-start gap-2">
                        {copy.checkError}
                        <Button
                            loading={query.isFetching}
                            onClick={() => query.refetch()}
                            size="sm"
                            type="button"
                            variant="outline"
                        >
                            {copy.section.retry}
                        </Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            <AccountWithdrawalsSection
                disabled={disabled}
                onRetry={onRetry}
                retryingTargetId={retryingTargetId}
                titleRef={titleRef}
                withdrawals={query.data?.withdrawals ?? []}
            />
        </>
    );
}

/**
 * The subscription comes from the account, never from Stripe, so the current plan still
 * shows when the catalog fails to load.
 */
export function AccountBillingPanel({ account }: AccountBillingPanelProps) {
    const { dictionary, locale } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const { isImpersonating } = useAuthRequestPanel();
    const searchParams = useSearchParams();
    const checkoutOutcome = searchParams.get("checkout");
    const chosenPriceId = searchParams.get("plan");
    const { data: catalog, isError } = useListPlans(locale);
    const { checkoutMutation, portalMutation } = usePaymentsMutations();
    const purchaseRedirecting = useIsPurchaseRedirecting();
    const withdrawals = useListWithdrawals();
    const withdrawalDialog = useWithdrawalDialog();

    const {
        liveSubscription,
        paymentPending,
        showPendingCard,
        showPlans,
        paymentFailed,
        awaitingConfirmation,
    } = billingStateOf(account, checkoutOutcome);

    useCheckoutReturn({
        awaiting: awaitingConfirmation,
        accountLoaded: account !== undefined,
        canConfirm: !isImpersonating,
        checkoutOutcome,
        sessionId: searchParams.get("session_id"),
    });

    if (!(catalog || isError)) {
        return <BillingSkeleton />;
    }

    if (catalog && !catalog.enabled) {
        return <AccountBillingPlaceholder />;
    }

    // Success is followed by a full navigation to Stripe, so the buttons stay locked
    // until the page is gone instead of inviting a second click.
    const checkoutRedirecting =
        checkoutMutation.isPending || checkoutMutation.isSuccess;
    const portalRedirecting =
        portalMutation.isPending || portalMutation.isSuccess;
    const actionsDisabled =
        isImpersonating ||
        awaitingConfirmation ||
        checkoutRedirecting ||
        portalRedirecting ||
        purchaseRedirecting;
    const plans = catalog?.plans ?? [];

    return (
        <div
            className="flex w-full flex-col gap-6 outline-none"
            ref={withdrawalDialog.panelRef}
            tabIndex={-1}
        >
            <CheckoutNotice
                billingCopy={billingCopy}
                confirmed={liveSubscription !== null}
                outcome={checkoutOutcome}
                paymentPending={paymentPending}
            />

            {paymentFailed ? (
                <Alert variant="destructive">
                    <AlertDescription>
                        {billingCopy.paymentFailed}
                    </AlertDescription>
                </Alert>
            ) : null}

            {liveSubscription ? (
                <CurrentPlanCard
                    disabled={actionsDisabled}
                    loading={portalRedirecting}
                    onManage={() => portalMutation.mutate()}
                    onWithdraw={withdrawalDialog.select}
                    paymentPending={paymentPending}
                    plans={plans}
                    subscription={liveSubscription}
                    withdrawal={withdrawals.data?.options.find(
                        (option) =>
                            option.targetId === liveSubscription.subscriptionId
                    )}
                />
            ) : null}
            {showPendingCard ? (
                <PendingPaymentCard
                    canOpenPortal={Boolean(account?.stripeCustomerId)}
                    disabled={actionsDisabled}
                    loading={portalRedirecting}
                    onOpenPortal={() => portalMutation.mutate()}
                />
            ) : null}
            {showPlans ? (
                <PlanList
                    disabled={actionsDisabled}
                    highlightedPriceId={chosenPriceId}
                    loadFailed={isError}
                    onSubscribe={(priceId) =>
                        checkoutMutation.mutate({ priceId })
                    }
                    plans={plans}
                    redirectingPriceId={
                        checkoutRedirecting
                            ? (checkoutMutation.variables?.priceId ?? null)
                            : null
                    }
                />
            ) : null}
            <WithdrawalsSlot
                disabled={actionsDisabled}
                onRetry={withdrawalDialog.retry}
                query={withdrawals}
                retryingTargetId={withdrawalDialog.retryingTargetId}
                titleRef={withdrawalDialog.titleRef}
            />
            {/* Reached with billing on or with the plan catalog failing: the balance and the
                purchase history come from the API, not from the provider, and a debit still
                applies while Stripe is down. */}
            <PurchasesSlot
                account={account}
                actionsDisabled={actionsDisabled}
                canConfirm={!isImpersonating}
                onWithdraw={withdrawalDialog.select}
                paymentPending={paymentPending}
                withdrawals={withdrawals.data}
            />
            {withdrawalDialog.dialog}
        </div>
    );
}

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
} from "@repo/sdk/src/types";
import {
    describePlanPrice,
    formatPeriodEnd,
} from "@repo/shared/utils/helpers/formatPlanPrice";
import { useSearchParams } from "next/navigation";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useCheckoutConfirmation } from "../(hooks)/useCheckoutConfirmation";
import { useConfirmCheckoutSession } from "../(hooks)/useConfirmCheckoutSession";
import { useListPlans } from "../(hooks)/useListPlans";
import {
    useIsPurchaseRedirecting,
    usePaymentsMutations,
} from "../(hooks)/usePaymentsMutations";
import { useShouldConfirmCheckoutReturn } from "../(hooks)/useShouldConfirmCheckoutReturn";
import { AccountBillingPlaceholder } from "./AccountBillingPlaceholder";
import { AccountCreditsSection } from "./AccountCreditsSection";
import { AccountPurchasesSection } from "./AccountPurchasesSection";
import { BillingPlanCard, type PlanEmphasis } from "./BillingPlanCard";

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
};

function CurrentPlanCard({
    subscription,
    plans,
    paymentPending,
    disabled,
    loading,
    onManage,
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
            </CardContent>
            <CardFooter className="border-border border-t pt-6">
                <Button
                    disabled={disabled}
                    loading={loading}
                    onClick={onManage}
                    type="button"
                    variant="outline"
                >
                    {billingCopy.manage}
                </Button>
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
}: {
    account: AccountDTO | undefined;
    actionsDisabled: boolean;
    canConfirm: boolean;
    paymentPending: boolean;
}) {
    return (
        <>
            <AccountCreditsSection
                disabled={actionsDisabled || paymentPending}
            />
            <AccountPurchasesSection
                canConfirm={canConfirm}
                disabled={actionsDisabled || paymentPending}
                ownedProductIds={account?.purchaseAccess?.productIds ?? []}
            />
        </>
    );
}

type AccountBillingPanelProps = {
    account: AccountDTO | undefined;
};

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
        <div className="flex w-full flex-col gap-6">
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
                    paymentPending={paymentPending}
                    plans={plans}
                    subscription={liveSubscription}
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
            {/* Reached with billing on or with the plan catalog failing: the balance and the
                purchase history come from the API, not from the provider, and a debit still
                applies while Stripe is down. */}
            <PurchasesSlot
                account={account}
                actionsDisabled={actionsDisabled}
                canConfirm={!isImpersonating}
                paymentPending={paymentPending}
            />
        </div>
    );
}

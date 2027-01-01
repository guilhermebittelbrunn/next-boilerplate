"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { buttonVariants } from "@repo/design-system/components/ui/button";
import {
    Card,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@repo/design-system/components/ui/card";
import { getDictionary } from "@repo/internationalization/client";
import {
    type PLAN_LIMIT_REACHED,
    type PlanAccessDenial,
    type PlanRequirement,
    planAccessDenial,
} from "@repo/sdk/src/types";
import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { withLocalePath } from "@/shared/lib/localePath";

const BILLING_TAB_PATH = "/account?tab=billing";

type PlanGateProps = {
    requirement: PlanRequirement;
    children: ReactNode;
    loadingFallback?: ReactNode;
};

/**
 * Anticipates the API's plan check with the access the API itself computed. When the
 * account cannot be read the content shows anyway: the API still refuses, and the refusal
 * reaches the person as a translated error.
 *
 * The plan's features reach the profile in a provider event of their own, after the
 * subscription, so every mount reads the account again instead of trusting the cache.
 */
export function PlanGate({
    requirement,
    children,
    loadingFallback = null,
}: PlanGateProps) {
    const { data: account, isError } = useMyAccount({
        refetchOnMount: "always",
    });

    // No data and no error also covers the server render and the wait for the token,
    // when the query is disabled and reports itself as not loading.
    if (!(account || isError)) {
        return loadingFallback;
    }

    const denial = account?.planAccess
        ? planAccessDenial(account.planAccess, requirement)
        : null;

    return denial ? <PlanGateInvite denial={denial} /> : children;
}

type PlanInviteReason = PlanAccessDenial | typeof PLAN_LIMIT_REACHED;

export function PlanGateInvite({ denial }: { denial: PlanInviteReason }) {
    const { dictionary, locale } = getDictionary();
    const planGateCopy = dictionary.apps.app.shared.planGate;
    const inviteCopy = {
        PLAN_FEATURE_REQUIRED: planGateCopy.featureRequired,
        PLAN_SUBSCRIPTION_REQUIRED: planGateCopy.subscriptionRequired,
        PLAN_LIMIT_REACHED: planGateCopy.limitReached,
    }[denial];

    return (
        <Card>
            <CardHeader>
                <CardTitle>{inviteCopy.title}</CardTitle>
                <CardDescription>{inviteCopy.description}</CardDescription>
            </CardHeader>
            <CardFooter>
                <Link
                    className={buttonVariants()}
                    href={withLocalePath(locale, BILLING_TAB_PATH)}
                >
                    {planGateCopy.viewPlans}
                </Link>
            </CardFooter>
        </Card>
    );
}

/** `status`, not `alert`: it is already on the page when it loads and must not interrupt. */
export function PlanNearLimitNotice({ remaining }: { remaining: number }) {
    const { dictionary, locale } = getDictionary();
    const { nearLimit, viewPlans } = dictionary.apps.app.shared.planGate;
    const message =
        remaining === 1 ? nearLimit.remaining.one : nearLimit.remaining.other;

    return (
        <Alert role="status">
            <TriangleAlertIcon aria-hidden="true" className="text-warning!" />
            <AlertTitle>{nearLimit.title}</AlertTitle>
            <AlertDescription className="gap-2">
                <p>
                    {message.replace(
                        "{count}",
                        new Intl.NumberFormat(locale).format(remaining)
                    )}
                </p>
                <Link
                    className={buttonVariants({
                        size: "sm",
                        variant: "outline",
                        className: "hit-area",
                    })}
                    href={withLocalePath(locale, BILLING_TAB_PATH)}
                >
                    {viewPlans}
                </Link>
            </AlertDescription>
        </Alert>
    );
}

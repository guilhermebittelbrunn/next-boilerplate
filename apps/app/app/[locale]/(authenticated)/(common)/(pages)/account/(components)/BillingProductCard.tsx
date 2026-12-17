"use client";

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
import { getDictionary } from "@repo/internationalization/client";
import type { OneTimeProductDTO } from "@repo/sdk/src/types";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { CheckIcon } from "lucide-react";

type BillingProductCardProps = {
    product: OneTimeProductDTO;
    owned: boolean;
    disabled: boolean;
    loading: boolean;
    onBuy: (priceId: string) => void;
};

type CreditsCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["apps"]["app"]["pages"]["common"]["account"]["billing"]["credits"];

export function formatPackCredits(
    credits: number,
    creditsCopy: CreditsCopy,
    locale: string
): string {
    return credits === 1
        ? creditsCopy.packCreditsOne
        : creditsCopy.packCredits.replace(
              "{count}",
              new Intl.NumberFormat(locale).format(credits)
          );
}

export function BillingProductCard({
    product,
    owned,
    disabled,
    loading,
    onBuy,
}: BillingProductCardProps) {
    const { dictionary, locale } = getDictionary();
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const purchasesCopy = billingCopy.purchases;
    const creditsCopy = billingCopy.credits;
    const isPack = product.credits !== null;
    const priceLabel = formatPlanPrice(
        product.unitAmount,
        product.currency,
        locale
    );

    let buyLabel = purchasesCopy.buy;
    if (isPack) {
        buyLabel = creditsCopy.buyPack;
    } else if (owned) {
        buyLabel = purchasesCopy.owned;
    }

    return (
        <Card className="h-full">
            <CardHeader>
                <CardTitle>{product.name}</CardTitle>
                {owned ? (
                    <CardAction>
                        <Badge variant="success">{purchasesCopy.owned}</Badge>
                    </CardAction>
                ) : null}
                {product.description ? (
                    <CardDescription>{product.description}</CardDescription>
                ) : null}
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
                {priceLabel ? (
                    <div className="flex flex-col gap-1">
                        <p className="font-semibold text-2xl tabular-nums tracking-tight">
                            {priceLabel}
                        </p>
                        <p className="text-muted-foreground text-sm">
                            {isPack
                                ? formatPackCredits(
                                      product.credits ?? 0,
                                      creditsCopy,
                                      locale
                                  )
                                : purchasesCopy.oneTimeLabel}
                        </p>
                    </div>
                ) : null}
                {product.features.length > 0 ? (
                    <ul className="flex flex-col gap-2 text-muted-foreground text-sm">
                        {product.features.map((feature) => (
                            <li
                                className="flex items-start gap-2"
                                key={feature}
                            >
                                <CheckIcon
                                    aria-hidden
                                    className="mt-0.5 size-4 shrink-0 text-primary"
                                />
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </CardContent>
            <CardFooter>
                <Button
                    className="w-full"
                    disabled={disabled || owned}
                    loading={loading}
                    onClick={() => onBuy(product.priceId)}
                    type="button"
                    variant="outline"
                >
                    {buyLabel}
                </Button>
            </CardFooter>
        </Card>
    );
}

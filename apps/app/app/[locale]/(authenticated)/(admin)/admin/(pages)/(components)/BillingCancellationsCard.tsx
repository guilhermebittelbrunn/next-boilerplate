"use client";

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@repo/design-system/components/ui/card";
import type {
    BillingCancellationOtherCause,
    BillingCancellationReason,
    BillingCancellationsDTO,
} from "@repo/sdk/src/types";
import { useId } from "react";

export type BillingCancellationsCopy = {
    title: string;
    description: string;
    requestedTitle: string;
    otherCausesTitle: string;
    reasons: Record<BillingCancellationReason, string>;
    causes: Record<BillingCancellationOtherCause, string>;
    commentNote: string;
    empty: string;
};

type BillingCancellationsCardProps = {
    cancellations: BillingCancellationsDTO;
    copy: BillingCancellationsCopy;
    locale: string;
    className?: string;
};

type CancellationGroupProps = {
    title: string;
    locale: string;
    rows: { key: string; label: string; count: number }[];
};

function CancellationGroup({ title, locale, rows }: CancellationGroupProps) {
    const titleId = useId();
    if (rows.length === 0) {
        return null;
    }
    const numberFormat = new Intl.NumberFormat(locale);

    return (
        <div className="flex min-w-0 flex-col gap-2">
            <h3
                className="font-medium text-muted-foreground text-sm"
                id={titleId}
            >
                {title}
            </h3>
            <ul
                aria-labelledby={titleId}
                className="flex flex-col divide-y divide-border"
            >
                {rows.map((row) => (
                    <li
                        className="flex items-center gap-3 py-2 text-sm first:pt-0 last:pb-0"
                        key={row.key}
                    >
                        <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">
                            {row.label}
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                            {numberFormat.format(row.count)}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function BillingCancellationsCard({
    cancellations,
    copy,
    locale,
    className,
}: BillingCancellationsCardProps) {
    const { requested, otherCauses, windowDays } = cancellations;
    const isEmpty = requested.length === 0 && otherCauses.length === 0;

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle className="text-balance">
                    {copy.title.replace("{days}", String(windowDays))}
                </CardTitle>
                <CardDescription className="text-pretty">
                    {copy.description}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
                {isEmpty ? (
                    <p className="max-w-[65ch] text-pretty text-muted-foreground text-sm">
                        {copy.empty}
                    </p>
                ) : (
                    <>
                        <div className="grid items-start gap-6 lg:grid-cols-2">
                            <CancellationGroup
                                locale={locale}
                                rows={requested.map(({ reason, count }) => ({
                                    key: reason,
                                    label: copy.reasons[reason],
                                    count,
                                }))}
                                title={copy.requestedTitle}
                            />
                            <CancellationGroup
                                locale={locale}
                                rows={otherCauses.map(({ cause, count }) => ({
                                    key: cause,
                                    label: copy.causes[cause],
                                    count,
                                }))}
                                title={copy.otherCausesTitle}
                            />
                        </div>
                        <p className="max-w-[65ch] text-pretty text-muted-foreground text-xs">
                            {copy.commentNote}
                        </p>
                    </>
                )}
            </CardContent>
        </Card>
    );
}

"use client";

import { Select } from "@repo/design-system/components/ui/select";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import {
    DEFAULT_SIGNUP_ORIGIN_PERIOD,
    SIGNUP_ORIGIN_PERIODS,
    type SignupOriginCounts,
    type SignupOriginPeriod,
    type SignupOriginsDTO,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useState } from "react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { useSignupOrigins } from "../(hooks)/useSignupOrigins";

const SKELETON_ROWS = ["first", "second", "third", "fourth"];
const PERIOD_SELECT_ID = "admin-signup-origins-period";

type Row = SignupOriginCounts & { key: string; label: string };

function hasCounts({ signUps, waitlist }: SignupOriginCounts): boolean {
    return signUps + waitlist > 0;
}

export function SignupOriginsSection() {
    const [days, setDays] = useState(DEFAULT_SIGNUP_ORIGIN_PERIOD);
    const { data, isLoading, isPlaceholderData, error, refetch, isFetching } =
        useSignupOrigins(days);
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.admin.home.signupOrigins;
    const numberFormat = new Intl.NumberFormat(locale);

    const loadError = error
        ? handleClientError(new FormattedError(error, locale))
        : null;

    const toRows = (summary: SignupOriginsDTO): Row[] => {
        const rows: Row[] = summary.origins.map(({ origin, ...counts }) => ({
            ...counts,
            key: `origin:${origin}`,
            label: origin,
        }));
        if (summary.others) {
            rows.push({
                ...summary.others,
                key: "others",
                label: copy.others.replace(
                    "{count}",
                    String(summary.others.origins)
                ),
            });
        }
        if (hasCounts(summary.unknown)) {
            rows.push({
                ...summary.unknown,
                key: "unknown",
                label: copy.unknown,
            });
        }
        return rows;
    };

    const renderTable = (summary: SignupOriginsDTO) => {
        const rows = toRows(summary);
        if (rows.length === 0) {
            return (
                <div className="flex flex-col gap-1 px-5 py-6 text-muted-foreground text-sm">
                    <p>{copy.empty.replace("{days}", String(summary.days))}</p>
                    <p className="text-pretty">{copy.hint}</p>
                </div>
            );
        }
        const showWaitlist = rows.some((row) => row.waitlist > 0);
        const onlyUnknown = rows.length === 1 && rows[0]?.key === "unknown";
        const numberCell =
            "w-px whitespace-nowrap px-3 py-3 text-right align-top tabular-nums last:pr-5";
        return (
            <>
                <table className="w-full text-sm">
                    <caption className="sr-only">{copy.title}</caption>
                    <thead>
                        <tr className="border-border border-b text-muted-foreground">
                            <th
                                className="px-5 py-3 text-left font-medium"
                                scope="col"
                            >
                                {copy.columns.origin}
                            </th>
                            <th
                                className={cn(numberCell, "font-medium")}
                                scope="col"
                            >
                                {copy.columns.signUps}
                            </th>
                            {showWaitlist ? (
                                <th
                                    className={cn(numberCell, "font-medium")}
                                    scope="col"
                                >
                                    {copy.columns.waitlist}
                                </th>
                            ) : null}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                className="border-border border-b last:border-0"
                                key={row.key}
                            >
                                <th
                                    className="px-5 py-3 text-left font-normal [overflow-wrap:anywhere]"
                                    scope="row"
                                >
                                    {row.label}
                                </th>
                                <td className={numberCell}>
                                    {numberFormat.format(row.signUps)}
                                </td>
                                {showWaitlist ? (
                                    <td className={numberCell}>
                                        {numberFormat.format(row.waitlist)}
                                    </td>
                                ) : null}
                            </tr>
                        ))}
                    </tbody>
                </table>
                {onlyUnknown ? (
                    <p className="text-pretty border-border border-t px-5 py-4 text-muted-foreground text-sm">
                        {copy.hint}
                    </p>
                ) : null}
                {summary.truncated ? (
                    <p className="text-pretty border-border border-t px-5 py-4 text-muted-foreground text-sm">
                        {copy.truncated}
                    </p>
                ) : null}
            </>
        );
    };

    const renderBody = () => {
        if (loadError) {
            return (
                <LoadErrorState
                    message={loadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            );
        }
        const loading = isLoading || !data;
        return (
            <div
                aria-busy={loading || isPlaceholderData}
                className={cn(
                    "overflow-hidden rounded-xl bg-card text-card-foreground shadow-card",
                    isPlaceholderData && "opacity-60"
                )}
            >
                {loading ? (
                    <div className="flex flex-col gap-4 px-5 py-4">
                        <Skeleton className="h-4 w-1/3" />
                        {SKELETON_ROWS.map((row) => (
                            <Skeleton className="h-5 w-full" key={row} />
                        ))}
                    </div>
                ) : (
                    renderTable(data)
                )}
            </div>
        );
    };

    return (
        <section
            aria-labelledby="admin-signup-origins-title"
            className="flex flex-col gap-4"
        >
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2
                        className="font-semibold text-lg tracking-tight"
                        id="admin-signup-origins-title"
                    >
                        {copy.title}
                    </h2>
                    <p className="max-w-[65ch] text-pretty text-muted-foreground text-sm">
                        {copy.description}
                    </p>
                </div>
                <Select
                    id={PERIOD_SELECT_ID}
                    label={copy.period.label}
                    onValueChange={(value) =>
                        setDays(Number(value) as SignupOriginPeriod)
                    }
                    options={SIGNUP_ORIGIN_PERIODS.map((period) => ({
                        value: String(period),
                        label: copy.period.option.replace(
                            "{days}",
                            String(period)
                        ),
                    }))}
                    searchable={false}
                    value={String(days)}
                />
            </div>
            {renderBody()}
        </section>
    );
}

"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { Download } from "lucide-react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { MetricStrip } from "@/shared/components/ui/MetricStrip";
import { useWaitlistExport } from "../(hooks)/useWaitlistExport";
import { useWaitlistSummary } from "../(hooks)/useWaitlistSummary";

/**
 * Shown while sign-ups are open, and afterwards for as long as anyone is left on the list,
 * so a fork that closed the list at launch can still export it.
 */
export function WaitlistSection() {
    const {
        data: summary,
        isLoading,
        error,
        refetch,
        isFetching,
    } = useWaitlistSummary();
    const { exportList, isExporting } = useWaitlistExport();
    const { dictionary, locale } = getDictionary();
    const waitlistCopy = dictionary.apps.app.pages.admin.home.waitlist;

    if (summary && !summary.enabled && summary.total === 0) {
        return null;
    }

    const loadError = error
        ? handleClientError(new FormattedError(error, locale))
        : null;
    const loading = isLoading || !summary;
    const total = summary?.total ?? 0;

    const metrics = [
        {
            key: "total",
            label: waitlistCopy.metrics.total.label,
            hint: waitlistCopy.metrics.total.hint,
            value: total,
        },
        {
            key: "last7Days",
            label: waitlistCopy.metrics.last7Days.label,
            hint: waitlistCopy.metrics.last7Days.hint,
            value: summary?.last7Days ?? 0,
        },
    ];

    return (
        <section
            aria-labelledby="admin-waitlist-title"
            className="flex flex-col gap-4"
        >
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2
                        className="font-semibold text-lg tracking-tight"
                        id="admin-waitlist-title"
                    >
                        {waitlistCopy.title}
                    </h2>
                    <p className="max-w-[65ch] text-pretty text-muted-foreground text-sm">
                        {waitlistCopy.description}
                    </p>
                </div>
                {loadError ? null : (
                    <Button
                        disabled={loading || total === 0 || isExporting}
                        loading={isExporting}
                        onClick={exportList}
                        variant="outline"
                    >
                        <Download aria-hidden="true" />
                        {waitlistCopy.export.button}
                    </Button>
                )}
            </div>
            {loadError ? (
                <LoadErrorState
                    message={loadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            ) : (
                <div className="overflow-hidden rounded-xl bg-card text-card-foreground shadow-card">
                    <MetricStrip
                        items={metrics}
                        loading={loading}
                        locale={locale}
                    />
                    {summary && !summary.enabled ? (
                        <p className="text-pretty border-border border-t px-5 py-4 text-muted-foreground text-sm">
                            {waitlistCopy.closedNotice}
                        </p>
                    ) : null}
                </div>
            )}
        </section>
    );
}

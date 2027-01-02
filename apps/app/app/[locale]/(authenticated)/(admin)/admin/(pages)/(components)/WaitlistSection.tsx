"use client";

import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { MetricStrip } from "@/shared/components/ui/MetricStrip";
import { useWaitlistSummary } from "../(hooks)/useWaitlistSummary";
import { LaunchNoticeStatus } from "./LaunchNoticeStatus";
import { WaitlistActions } from "./WaitlistActions";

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
    const { dictionary, locale } = getDictionary();
    const waitlistCopy = dictionary.apps.app.pages.admin.home.waitlist;

    const notice = summary?.launchNotice;

    if (
        summary &&
        !summary.enabled &&
        summary.total === 0 &&
        notice?.status !== "deleting"
    ) {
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
                {loadError ? null : <WaitlistActions summary={summary} />}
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
                    {summary ? <LaunchNoticeStatus summary={summary} /> : null}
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

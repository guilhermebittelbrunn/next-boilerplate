import { getDictionary } from "@repo/internationalization/client";
import type { globalTranslations } from "@repo/internationalization/translations/global";
import type { WaitlistSummaryDTO } from "@repo/sdk/src/types";
import { MetricStrip } from "@/shared/components/ui/MetricStrip";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";

type SituationCopy =
    (typeof globalTranslations)["pt-br"]["apps"]["app"]["pages"]["admin"]["home"]["waitlist"]["launchNotice"]["situation"];

const NOTE_CLASS =
    "flex flex-col gap-1 border-border border-t px-5 py-4 text-pretty text-sm";

function situationOf(
    { launchNotice: notice, total }: WaitlistSummaryDTO,
    copy: SituationCopy,
    locale: string,
    formatDate: (input: string) => string
): string | null {
    switch (notice.status) {
        case "sending":
            return notice.running
                ? copy.running
                : copy[notice.pausedBy ?? "waiting"];
        case "done":
            return notice.failed > 0 ? copy.doneWithFailures : copy.done;
        case "deleting":
            return copy.deleting.replace(
                "{count}",
                total.toLocaleString(locale)
            );
        case "deleted":
            return notice.deletedAt
                ? copy.deleted.replace("{date}", formatDate(notice.deletedAt))
                : null;
        default:
            return null;
    }
}

export function LaunchNoticeStatus({
    summary,
}: {
    summary: WaitlistSummaryDTO;
}) {
    const { dictionary, locale } = getDictionary();
    const waitlistCopy = dictionary.apps.app.pages.admin.home.waitlist;
    const copy = waitlistCopy.launchNotice;
    const formatDate = useFormatDisplayDateTime();
    const notice = summary.launchNotice;
    const { status } = notice;
    const counting = status === "sending" || status === "done";

    const message = situationOf(summary, copy.situation, locale, formatDate);
    const estimate =
        notice.estimatedDays === 1 ? copy.estimate.one : copy.estimate.other;
    const blocked =
        status === "idle" || status === "sending" ? notice.missing : [];

    return (
        <>
            {counting ? (
                <MetricStrip
                    className="border-border border-t"
                    items={(["sent", "remaining", "failed"] as const).map(
                        (key) => ({
                            key,
                            label: copy.metrics[key].label,
                            hint: copy.metrics[key].hint,
                            value: notice[key],
                        })
                    )}
                    locale={locale}
                />
            ) : null}
            {message ? (
                <div aria-live="polite" className={NOTE_CLASS}>
                    <p>{message}</p>
                    {status === "sending" && notice.estimatedDays > 0 ? (
                        <p className="text-muted-foreground tabular-nums">
                            {estimate.replace(
                                "{days}",
                                notice.estimatedDays.toLocaleString(locale)
                            )}
                        </p>
                    ) : null}
                    {counting && notice.lastRunAt ? (
                        <p className="text-muted-foreground tabular-nums">
                            {copy.lastRun.replace(
                                "{date}",
                                formatDate(notice.lastRunAt)
                            )}
                        </p>
                    ) : null}
                </div>
            ) : null}
            {blocked.length > 0 ? (
                <ul className={`${NOTE_CLASS} text-muted-foreground`}>
                    {blocked.map((requirement) => (
                        <li className="break-words" key={requirement}>
                            {copy.missing[requirement]}
                        </li>
                    ))}
                </ul>
            ) : null}
        </>
    );
}

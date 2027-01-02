"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import type { WaitlistSummaryDTO } from "@repo/sdk/src/types";
import { Download } from "lucide-react";
import { useWaitlistExport } from "../(hooks)/useWaitlistExport";
import { DeleteWaitlistDialog } from "./DeleteWaitlistDialog";
import { SendLaunchNoticeDialog } from "./SendLaunchNoticeDialog";

/** `summary` is absent while it loads: only the export shows, disabled. */
export function WaitlistActions({
    summary,
}: {
    summary: WaitlistSummaryDTO | undefined;
}) {
    const { dictionary } = getDictionary();
    const waitlistCopy = dictionary.apps.app.pages.admin.home.waitlist;
    const { exportList, isExporting } = useWaitlistExport();
    const notice = summary?.launchNotice;
    const total = summary?.total ?? 0;

    return (
        <div className="flex flex-wrap gap-2">
            {notice?.status === "idle" ? (
                <SendLaunchNoticeDialog
                    estimatedDays={notice.estimatedDays}
                    missing={notice.missing}
                    total={total}
                />
            ) : null}
            <Button
                disabled={total === 0 || isExporting}
                loading={isExporting}
                onClick={exportList}
                variant="outline"
            >
                <Download aria-hidden="true" />
                {waitlistCopy.export.button}
            </Button>
            {notice && notice.status !== "sending" ? (
                <DeleteWaitlistDialog
                    disabled={total === 0 && notice.status !== "deleting"}
                    notified={notice.sent}
                    signUpsOpen={summary.enabled}
                    total={total}
                />
            ) : null}
        </div>
    );
}

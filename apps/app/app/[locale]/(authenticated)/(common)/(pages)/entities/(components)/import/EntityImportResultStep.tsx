"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import { Progress } from "@repo/design-system/components/ui/progress";
import { getDictionary } from "@repo/internationalization/client";
import { CircleAlertIcon, DownloadIcon } from "lucide-react";
import { Footer } from "@/shared/components/ui/Footer";
import type { EntityImportStatus } from "../../(hooks)/useEntityImport";

const PERCENT = 100;

type EntityImportResultStepProps = {
    status: EntityImportStatus;
    sent: number;
    total: number;
    imported: number;
    leftOut: number;
    errorMessage: string | null;
    onResume: () => void;
    onFinish: () => void;
    onViewList: () => void;
    onDownloadErrors: () => void;
};

export function EntityImportResultStep({
    status,
    sent,
    total,
    imported,
    leftOut,
    errorMessage,
    onResume,
    onFinish,
    onViewList,
    onDownloadErrors,
}: EntityImportResultStepProps) {
    const { dictionary, locale } = getDictionary();
    const importCopy = dictionary.apps.app.pages.common.entities.import;
    const copy = importCopy.result;
    const numberFormat = new Intl.NumberFormat(locale);
    const counted = (forms: { one: string; other: string }, count: number) =>
        count === 1
            ? forms.one
            : forms.other.replace("{count}", numberFormat.format(count));
    const progress = copy.progress
        .replace("{done}", numberFormat.format(sent))
        .replace("{total}", numberFormat.format(total));
    const hasLeftOut = status === "done" && leftOut > 0;

    return (
        <div className="flex flex-col gap-4">
            <output className="flex flex-col gap-2">
                {status === "sending" ? (
                    <span className="text-muted-foreground text-sm">
                        {copy.sending}
                    </span>
                ) : null}
                <span className="font-semibold text-3xl tabular-nums tracking-tight">
                    {status === "sending"
                        ? progress
                        : counted(copy.imported, imported)}
                </span>
                {hasLeftOut ? (
                    <span className="text-muted-foreground text-sm">
                        {counted(copy.leftOut, leftOut)}
                    </span>
                ) : null}
            </output>
            {status === "sending" ? (
                <Progress
                    aria-label={copy.sending}
                    value={total > 0 ? (sent / total) * PERCENT : 0}
                />
            ) : null}
            {status === "interrupted" ? (
                <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>{copy.interrupted}</AlertTitle>
                    <AlertDescription>
                        <p>{errorMessage}</p>
                    </AlertDescription>
                </Alert>
            ) : null}
            {hasLeftOut ? (
                <Button
                    className="self-start"
                    onClick={onDownloadErrors}
                    type="button"
                    variant="outline"
                >
                    <DownloadIcon aria-hidden="true" />
                    {importCopy.review.downloadErrors}
                </Button>
            ) : null}
            {status === "interrupted" ? (
                <Footer
                    backLabel={copy.finish}
                    confirmLabel={copy.resume}
                    onBack={onFinish}
                    onConfirm={onResume}
                />
            ) : null}
            {status === "done" ? (
                <Footer
                    confirmLabel={copy.viewList}
                    onConfirm={onViewList}
                    showBack={false}
                />
            ) : null}
        </div>
    );
}

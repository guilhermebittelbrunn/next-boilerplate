"use client";

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
    ToggleGroup,
    ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { getDictionary } from "@repo/internationalization/client";
import {
    getPublishedLocales,
    resolveLocale,
} from "@repo/internationalization/utils";
import type { WaitlistLaunchNoticeRequirement } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { Send } from "lucide-react";
import { useState } from "react";
import { languages } from "@/shared/components/ui/LanguageSwitcher";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import {
    useSendLaunchNoticeTest,
    useStartLaunchNotice,
} from "../(hooks)/useLaunchNotice";
import { useLaunchNoticePreview } from "../(hooks)/useLaunchNoticePreview";

type SendLaunchNoticeDialogProps = {
    total: number;
    estimatedDays: number;
    /** Keeps the confirmation off; the preview and the test stay reachable where they work. */
    missing: WaitlistLaunchNoticeRequirement[];
};

export function SendLaunchNoticeDialog({
    total,
    estimatedDays,
    missing,
}: SendLaunchNoticeDialogProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.admin.home.waitlist.launchNotice;
    const [open, setOpen] = useState(false);
    const [previewLocale, setPreviewLocale] = useState<string>(() =>
        resolveLocale(locale)
    );
    const preview = useLaunchNoticePreview(previewLocale, open);
    const test = useSendLaunchNoticeTest();
    const start = useStartLaunchNotice();

    const published = languages.filter(({ value }) =>
        getPublishedLocales().includes(value)
    );
    const previewable = !(
        missing.includes("webUrl") || missing.includes("appUrl")
    );
    const estimate =
        estimatedDays === 1 ? copy.estimate.one : copy.estimate.other;

    const renderPreview = () => {
        if (preview.error) {
            return (
                <LoadErrorState
                    message={handleClientError(
                        new FormattedError(preview.error, locale)
                    )}
                    onRetry={() => preview.refetch()}
                    retrying={preview.isFetching}
                />
            );
        }
        if (!preview.data) {
            return <Skeleton className="h-80 w-full" />;
        }
        return (
            <div className="flex min-w-0 flex-col gap-2">
                <p className="text-sm [overflow-wrap:anywhere]">
                    <span className="text-muted-foreground">
                        {copy.dialog.subject}:{" "}
                    </span>
                    {preview.data.subject}
                </p>
                <iframe
                    className="h-80 w-full rounded-md border border-border bg-white"
                    sandbox=""
                    srcDoc={preview.data.html}
                    title={copy.dialog.frameTitle}
                />
            </div>
        );
    };

    return (
        <AlertDialog
            onOpenChange={(next) => {
                if (next || !start.isPending) {
                    setOpen(next);
                }
            }}
            open={open}
        >
            <AlertDialogTrigger asChild>
                <Button disabled={total === 0 || !previewable}>
                    <Send aria-hidden="true" />
                    {copy.send}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto overscroll-contain data-[size=default]:sm:max-w-2xl">
                <AlertDialogHeader>
                    <AlertDialogTitle>{copy.dialog.title}</AlertDialogTitle>
                    <AlertDialogDescription className="text-pretty">
                        {copy.dialog.description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {published.length > 1 ? (
                    <ToggleGroup
                        aria-label={copy.dialog.language}
                        className="max-w-full flex-wrap"
                        onValueChange={(value) => {
                            if (value) {
                                setPreviewLocale(value);
                            }
                        }}
                        type="single"
                        value={previewLocale}
                        variant="outline"
                    >
                        {published.map(({ label, value }) => (
                            <ToggleGroupItem
                                key={value}
                                lang={value}
                                value={value}
                            >
                                {label}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                ) : null}
                {renderPreview()}
                <div className="flex flex-col gap-1 text-pretty text-muted-foreground text-sm">
                    <p className="tabular-nums">
                        {estimate.replace(
                            "{days}",
                            estimatedDays.toLocaleString(locale)
                        )}
                    </p>
                    <p>{copy.dialog.lateSignups}</p>
                    {missing.map((requirement) => (
                        <p className="break-words" key={requirement}>
                            {copy.missing[requirement]}
                        </p>
                    ))}
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={start.isPending}>
                        {copy.dialog.cancel}
                    </AlertDialogCancel>
                    <Button
                        disabled={
                            !preview.data ||
                            missing.includes("email") ||
                            start.isPending
                        }
                        loading={test.isPending}
                        onClick={() => test.run(previewLocale)}
                        type="button"
                        variant="outline"
                    >
                        {copy.dialog.test}
                    </Button>
                    {/* Not an `AlertDialogAction`, which would close before the answer. */}
                    <Button
                        disabled={!preview.data || missing.length > 0}
                        loading={start.isPending}
                        onClick={() =>
                            start.run(undefined, () => setOpen(false))
                        }
                        type="button"
                    >
                        {copy.dialog.confirm.replace(
                            "{count}",
                            total.toLocaleString(locale)
                        )}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

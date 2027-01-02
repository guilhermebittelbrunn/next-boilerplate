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
import { getDictionary } from "@repo/internationalization/client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useDeleteWaitlist } from "../(hooks)/useLaunchNotice";

type DeleteWaitlistDialogProps = {
    total: number;
    notified: number;
    signUpsOpen: boolean;
    disabled: boolean;
};

export function DeleteWaitlistDialog({
    total,
    notified,
    signUpsOpen,
    disabled,
}: DeleteWaitlistDialogProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.admin.home.waitlist.delete;
    const [open, setOpen] = useState(false);
    const { run, isPending } = useDeleteWaitlist();

    return (
        <AlertDialog
            onOpenChange={(next) => {
                if (next || !isPending) {
                    setOpen(next);
                }
            }}
            open={open}
        >
            <AlertDialogTrigger asChild>
                <Button
                    className="text-destructive hover:text-destructive"
                    disabled={disabled}
                    variant="outline"
                >
                    <Trash2 aria-hidden="true" />
                    {copy.button}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
                <AlertDialogHeader>
                    <AlertDialogTitle>{copy.dialog.title}</AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="flex flex-col gap-2 text-pretty [overflow-wrap:anywhere]">
                            <p className="tabular-nums">
                                {copy.dialog.description.replace(
                                    "{count}",
                                    total.toLocaleString(locale)
                                )}
                            </p>
                            {notified === 0 ? (
                                <p>{copy.dialog.notSent}</p>
                            ) : null}
                            {signUpsOpen ? (
                                <p>{copy.dialog.stillOpen}</p>
                            ) : null}
                            <p>{copy.dialog.metricsNote}</p>
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>
                        {copy.dialog.cancel}
                    </AlertDialogCancel>
                    <Button
                        loading={isPending}
                        onClick={() => run(undefined, () => setOpen(false))}
                        type="button"
                        variant="destructive"
                    >
                        {copy.dialog.confirm}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

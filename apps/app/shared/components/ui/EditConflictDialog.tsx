"use client";

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import { type RefObject, useState } from "react";

type EditConflictDialogProps = {
    open: boolean;
    onClose: () => void;
    /** Both reject on failure; whoever runs the request reports it. */
    onReload: () => Promise<void>;
    onOverwrite: () => Promise<void>;
    formRef: RefObject<HTMLFormElement | null>;
};

export function EditConflictDialog({
    open,
    onClose,
    onReload,
    onOverwrite,
    formRef,
}: EditConflictDialogProps) {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.shared.editConflict;
    const [pending, setPending] = useState<"reload" | "overwrite" | null>(null);

    const run = async (
        exit: "reload" | "overwrite",
        action: () => Promise<void>
    ) => {
        setPending(exit);
        try {
            await action();
        } catch {
            // Already reported; the dialog only has to close over the untouched form.
        }
        setPending(null);
        onClose();
    };

    return (
        <AlertDialog
            onOpenChange={(nextOpen) => {
                if (!(nextOpen || pending)) {
                    onClose();
                }
            }}
            open={open}
        >
            <AlertDialogContent
                className="data-[size=default]:sm:max-w-xl"
                onCloseAutoFocus={(event) => {
                    // No trigger opened this dialog, so focus would land on the body.
                    event.preventDefault();
                    formRef.current
                        ?.querySelector<HTMLElement>('button[type="submit"]')
                        ?.focus();
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{copy.title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {copy.description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="sm:flex-wrap">
                    <AlertDialogCancel disabled={pending !== null}>
                        {copy.stay}
                    </AlertDialogCancel>
                    <Button
                        disabled={pending !== null}
                        loading={pending === "reload"}
                        onClick={() => run("reload", onReload)}
                        type="button"
                        variant="secondary"
                    >
                        {copy.reload}
                    </Button>
                    <Button
                        disabled={pending !== null}
                        loading={pending === "overwrite"}
                        onClick={() => run("overwrite", onOverwrite)}
                        type="button"
                        variant="destructive"
                    >
                        {copy.overwrite}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

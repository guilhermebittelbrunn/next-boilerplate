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
import { Spinner } from "@repo/design-system/components/ui/spinner";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { ENTITY_BULK_MAX_IDS } from "@repo/sdk/src/types";
import {
    ToggleLeftIcon,
    ToggleRightIcon,
    Trash2Icon,
    XIcon,
} from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";

export type EntityBulkAction = "enable" | "disable" | "delete";

type EntitySelectionBarProps = {
    count: number;
    /** Some write is in flight, so the actions ignore clicks. */
    busy: boolean;
    pendingAction: EntityBulkAction | null;
    onEnable: () => void;
    onDisable: () => void;
    onDelete: () => Promise<unknown>;
    onClear: () => void;
};

const DELETE_BUTTON = '[data-slot="entity-bulk-delete"]';

/** The header checkbox is disabled when no row is left, which leaves the search field. */
function focusTable() {
    const target =
        document.querySelector<HTMLElement>(
            '[data-slot="table-select-all"]:not(:disabled)'
        ) ?? document.querySelector<HTMLElement>('[data-slot="table-search"]');
    target?.focus();
}

export function EntitySelectionBar({
    count,
    busy,
    pendingAction,
    onEnable,
    onDisable,
    onDelete,
    onClear,
}: EntitySelectionBarProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.entities.list.bulk;
    const formatNumber = new Intl.NumberFormat(locale);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const barRef = useRef<HTMLElement>(null);
    const limitId = useId();

    const overLimit = count > ENTITY_BULK_MAX_IDS;
    const blocked = busy || overLimit;
    const deleting = pendingAction === "delete";

    // The bar leaves the page together with the selection. Focus is read while the bar is
    // still in the document and moved after it is gone.
    useLayoutEffect(() => {
        const bar = barRef.current;
        return () => {
            if (bar?.contains(document.activeElement)) {
                queueMicrotask(focusTable);
            }
        };
    }, []);

    const confirmDelete = async () => {
        try {
            await onDelete();
        } catch {
            // The mutation already reports the failure; the dialog only has to close.
        }
        setConfirmOpen(false);
    };

    const actions = [
        {
            key: "enable" as const,
            label: copy.enable,
            icon: <ToggleRightIcon aria-hidden="true" />,
            onClick: onEnable,
        },
        {
            key: "disable" as const,
            label: copy.disable,
            icon: <ToggleLeftIcon aria-hidden="true" />,
            onClick: onDisable,
        },
        {
            key: "delete" as const,
            label: copy.delete,
            icon: <Trash2Icon aria-hidden="true" />,
            onClick: () => setConfirmOpen(true),
            slot: "entity-bulk-delete",
            className: "text-destructive hover:text-destructive",
        },
    ];

    // Icons alone until the bar itself is wide enough for the longest labels.
    const buttonClass =
        "w-9 has-[>svg]:px-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 @2xl:w-auto @2xl:has-[>svg]:px-3";
    const labelClass = "sr-only @2xl:not-sr-only";

    return (
        <section
            aria-label={copy.label}
            className="@container w-full"
            ref={barRef}
        >
            <div className="flex items-center gap-3">
                <div className="mr-auto min-w-0">
                    <p className="font-medium text-sm tabular-nums">
                        {count === 1
                            ? copy.selectedOne
                            : copy.selected.replace(
                                  "{count}",
                                  formatNumber.format(count)
                              )}
                    </p>
                    {overLimit ? (
                        <p
                            className="text-muted-foreground text-xs"
                            id={limitId}
                        >
                            {copy.overLimit.replace(
                                "{limit}",
                                formatNumber.format(ENTITY_BULK_MAX_IDS)
                            )}
                        </p>
                    ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                    {actions.map((action) => (
                        <Button
                            aria-describedby={overLimit ? limitId : undefined}
                            aria-disabled={blocked || undefined}
                            className={cn(buttonClass, action.className)}
                            data-slot={action.slot}
                            key={action.key}
                            onClick={blocked ? undefined : action.onClick}
                            title={action.label}
                            type="button"
                            variant="outline"
                        >
                            {pendingAction === action.key ? (
                                <Spinner aria-hidden="true" />
                            ) : (
                                action.icon
                            )}
                            <span className={labelClass}>{action.label}</span>
                        </Button>
                    ))}
                    <Button
                        className={buttonClass}
                        onClick={onClear}
                        title={copy.clear}
                        type="button"
                        variant="ghost"
                    >
                        <XIcon aria-hidden="true" />
                        <span className={labelClass}>{copy.clear}</span>
                    </Button>
                </div>
            </div>

            <AlertDialog
                onOpenChange={(open) => {
                    if (!(open || deleting)) {
                        setConfirmOpen(false);
                    }
                }}
                open={confirmOpen}
            >
                <AlertDialogContent
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        const trigger =
                            document.querySelector<HTMLElement>(DELETE_BUTTON);
                        if (trigger) {
                            trigger.focus();
                            return;
                        }
                        focusTable();
                    }}
                    size="sm"
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {count === 1
                                ? copy.confirmTitleOne
                                : copy.confirmTitle.replace(
                                      "{count}",
                                      formatNumber.format(count)
                                  )}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {copy.confirmDescription}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>
                            {copy.confirmCancel}
                        </AlertDialogCancel>
                        <Button
                            loading={deleting}
                            onClick={confirmDelete}
                            type="button"
                            variant="destructive"
                        >
                            {copy.delete}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}

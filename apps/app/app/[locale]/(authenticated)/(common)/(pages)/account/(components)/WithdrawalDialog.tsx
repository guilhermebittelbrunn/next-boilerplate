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
import type { WithdrawalOptionDTO } from "@repo/sdk/src/types";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { WithdrawalSupportLink } from "./WithdrawalSupportLink";

type WithdrawalDialogProps = {
    open: boolean;
    /** Kept after closing, so the content does not empty while the dialog leaves. */
    option: WithdrawalOptionDTO | null;
    name: string;
    pending: boolean;
    onConfirm: (targetId: string) => void;
    onClose: () => void;
    onRestoreFocus: () => void;
};

export function WithdrawalDialog({
    open,
    option,
    name,
    pending,
    onConfirm,
    onClose,
    onRestoreFocus,
}: WithdrawalDialogProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;

    if (!option) {
        return null;
    }

    const amount =
        formatPlanPrice(option.amount, option.currency, locale) ?? "—";
    let loses = copy.dialog.losesPurchase;
    if (option.kind === "subscription") {
        loses = copy.dialog.losesSubscription;
    } else if (option.credits !== null) {
        loses = copy.dialog.losesCredits.replace(
            "{count}",
            option.credits.toLocaleString(locale)
        );
    }

    return (
        <AlertDialog
            onOpenChange={(next) => {
                if (!(next || pending)) {
                    onClose();
                }
            }}
            open={open}
        >
            <AlertDialogContent
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    onRestoreFocus();
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle className="[overflow-wrap:anywhere]">
                        {option.creditsSpent
                            ? copy.spent.title
                            : copy.dialog.title.replace("{name}", name)}
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="flex flex-col gap-2 text-pretty">
                            {option.creditsSpent ? (
                                <>
                                    <p>{copy.spent.description}</p>
                                    <WithdrawalSupportLink />
                                </>
                            ) : (
                                <>
                                    <p>
                                        {copy.dialog.refund.replace(
                                            "{amount}",
                                            amount
                                        )}
                                    </p>
                                    <p>{loses}</p>
                                    {option.hasLaterCharges ? (
                                        <p>{copy.dialog.laterCharges}</p>
                                    ) : null}
                                </>
                            )}
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={pending}>
                        {option.creditsSpent
                            ? copy.spent.close
                            : copy.dialog.cancel}
                    </AlertDialogCancel>
                    {option.creditsSpent ? null : (
                        // Not an `AlertDialogAction`, which would close before the answer.
                        <Button
                            loading={pending}
                            onClick={() => onConfirm(option.targetId)}
                            type="button"
                            variant="destructive"
                        >
                            {copy.dialog.confirm}
                        </Button>
                    )}
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import type { PlanPriceDTO, UpdatedPlanPriceDTO } from "@repo/sdk/src/types";
import { parseMajorAmount } from "@repo/shared/utils/helpers/currencyMinorUnit";
import { describePlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { type FormEvent, useMemo, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { useUpdatePlanPrice } from "../(hooks)/useUpdatePlanPrice";
import {
    buildPlanPriceFormSchema,
    type PlanPriceFormValues,
} from "../(validations)/planPriceFormSchema";

/** Refusals after which the dialog is describing a price that is no longer the current one. */
const STALE_CODES = new Set([
    "PAYMENTS_PLAN_PRICE_CHANGED",
    "PAYMENTS_PLAN_PRICE_INCOMPLETE",
    "PAYMENTS_PLAN_NOT_FOUND",
]);

const EMPTY_VALUES: PlanPriceFormValues = { amount: "" };

type PlanPriceDialogProps = {
    plan: PlanPriceDTO;
    open: boolean;
    onClose: () => void;
    onUpdated: (result: UpdatedPlanPriceDTO) => void;
    onCloseAutoFocus: (event: Event) => void;
};

export function PlanPriceDialog({
    plan,
    open,
    onClose,
    onUpdated,
    onCloseAutoFocus,
}: PlanPriceDialogProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.admin.planPrices.dialog;
    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const updateMutation = useUpdatePlanPrice();
    const confirmRef = useRef<HTMLButtonElement>(null);
    const { pendingUnitAmount, currency, unitAmount: currentAmount } = plan;
    const finishing = pendingUnitAmount !== null;

    const schema = useMemo(
        () =>
            buildPlanPriceFormSchema(dictionary, {
                currency,
                currentAmount,
                locale,
            }),
        [dictionary, currency, currentAmount, locale]
    );
    const form = useForm<PlanPriceFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_VALUES,
    });

    const describe = (unitAmount: number | null) =>
        describePlanPrice(billingCopy, { ...plan, unitAmount }, locale) ?? "";

    const typed = useWatch({ control: form.control, name: "amount" });
    const typedAmount = schema.safeParse({ amount: typed }).success
        ? parseMajorAmount(typed, currency, locale)
        : null;

    const close = () => {
        form.reset(EMPTY_VALUES);
        onClose();
    };

    const submit = (unitAmount: number) => {
        if (updateMutation.isPending) {
            return;
        }
        updateMutation.mutate(
            { priceId: plan.priceId, unitAmount },
            {
                onSuccess: (result) => {
                    onUpdated(result);
                    close();
                },
                onError: (error) => {
                    if (STALE_CODES.has(apiErrorCodeOf(error) ?? "")) {
                        close();
                    }
                },
            }
        );
    };

    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
        if (finishing) {
            event.preventDefault();
            submit(pendingUnitAmount);
            return;
        }
        form.handleSubmit(({ amount }) => {
            const unitAmount = parseMajorAmount(amount, currency, locale);
            if (unitAmount !== null) {
                submit(unitAmount);
            }
        })(event);
    };

    // The dialog has no AlertDialogCancel for Radix to focus on open.
    const handleOpenAutoFocus = (event: Event) => {
        event.preventDefault();
        if (finishing) {
            confirmRef.current?.focus();
        } else {
            form.setFocus("amount");
        }
    };

    return (
        <AlertDialog
            onOpenChange={(nextOpen) => {
                if (!(nextOpen || updateMutation.isPending)) {
                    close();
                }
            }}
            open={open}
        >
            <AlertDialogContent
                onCloseAutoFocus={onCloseAutoFocus}
                onOpenAutoFocus={handleOpenAutoFocus}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle className="[overflow-wrap:anywhere]">
                        {(finishing ? copy.finishTitle : copy.title).replace(
                            "{plan}",
                            plan.name
                        )}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {finishing ? copy.finishExplanation : copy.explanation}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Form {...form}>
                    <form
                        className="flex w-full min-w-0 flex-col gap-4"
                        onSubmit={onSubmit}
                    >
                        <p className="text-sm tabular-nums">
                            {copy.current.replace(
                                "{price}",
                                describe(currentAmount)
                            )}
                        </p>
                        {finishing ? null : (
                            <FormContainer className="md:grid-cols-1">
                                <HookFormInput
                                    autoComplete="off"
                                    inputMode="decimal"
                                    label={copy.amountLabel.replace(
                                        "{currency}",
                                        currency.toUpperCase()
                                    )}
                                    name="amount"
                                    required
                                />
                            </FormContainer>
                        )}
                        <p
                            aria-live="polite"
                            className="min-h-5 font-medium text-sm tabular-nums"
                        >
                            {(finishing ? pendingUnitAmount : typedAmount) ===
                            null
                                ? null
                                : copy.change
                                      .replace(
                                          "{from}",
                                          describe(currentAmount)
                                      )
                                      .replace(
                                          "{to}",
                                          describe(
                                              pendingUnitAmount ?? typedAmount
                                          )
                                      )}
                        </p>
                        <p className="text-pretty text-muted-foreground text-sm">
                            {copy.delayNotice}
                        </p>
                        <AlertDialogFooter>
                            <Button
                                disabled={updateMutation.isPending}
                                onClick={close}
                                type="button"
                                variant="outline"
                            >
                                {copy.cancel}
                            </Button>
                            <Button
                                loading={updateMutation.isPending}
                                ref={confirmRef}
                                type="submit"
                            >
                                {finishing ? copy.finishConfirm : copy.confirm}
                            </Button>
                        </AlertDialogFooter>
                    </form>
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

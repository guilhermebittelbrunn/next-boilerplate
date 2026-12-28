"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormRadioGroup } from "@repo/design-system/components/form/hookform/hookformRadioGroup";
import { HookFormTextarea } from "@repo/design-system/components/form/hookform/hookformTextarea";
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
import { FeedbackType } from "@repo/sdk/src/types";
import { usePathname } from "next/navigation";
import { type RefObject, useMemo } from "react";
import { useForm } from "react-hook-form";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { useSendFeedback } from "@/shared/hooks/useSendFeedback";
import { contactPageUrl } from "@/shared/lib/contactPageUrl";
import { feedbackPageFrom } from "@/shared/lib/feedbackPage";
import {
    buildFeedbackSchema,
    type FeedbackFormValues,
} from "@/shared/lib/feedbackSchema";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";

type FeedbackDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusRef: RefObject<HTMLButtonElement | null>;
};

const EMPTY_VALUES: FeedbackFormValues = {
    type: FeedbackType.SUGGESTION,
    message: "",
};

export function FeedbackDialog({
    open,
    onOpenChange,
    returnFocusRef,
}: FeedbackDialogProps) {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const page = feedbackPageFrom(usePathname());
    const sendFeedback = useSendFeedback();
    const copy = dictionary.apps.app.shared.feedback;
    const supportHref = contactPageUrl(locale);

    const schema = useMemo(() => buildFeedbackSchema(dictionary), [dictionary]);
    // The form outlives the dialog content, so closing keeps the draft.
    const form = useForm<FeedbackFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_VALUES,
    });

    // Radix's AlertDialog sends the opening focus to an AlertDialogCancel, and there is
    // none here, so focus would stay behind the dialog.
    const handleOpenAutoFocus = (event: Event) => {
        event.preventDefault();
        form.setFocus("message");
    };

    // The menu item that opened the dialog is gone by now, so Radix has nowhere to hand
    // focus back to.
    const handleCloseAutoFocus = (event: Event) => {
        event.preventDefault();
        returnFocusRef.current?.focus();
    };

    const onSubmit = (values: FeedbackFormValues) => {
        sendFeedback.mutate(
            { ...values, page },
            {
                onSuccess: () => {
                    form.reset(EMPTY_VALUES);
                    onOpenChange(false);
                },
            }
        );
    };

    return (
        <AlertDialog onOpenChange={onOpenChange} open={open}>
            <AlertDialogContent
                className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto overscroll-contain"
                onCloseAutoFocus={handleCloseAutoFocus}
                onOpenAutoFocus={handleOpenAutoFocus}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{copy.title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {copy.description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <ImpersonationReadOnlyNotice />
                <Form {...form}>
                    <form
                        className="flex w-full min-w-0 flex-col"
                        onSubmit={form.handleSubmit(onSubmit)}
                    >
                        <FormContainer className="md:grid-cols-1">
                            <HookFormRadioGroup
                                label={copy.typeLabel}
                                name="type"
                                options={Object.values(FeedbackType).map(
                                    (value) => ({
                                        value,
                                        label: copy.types[value],
                                    })
                                )}
                                orientation="horizontal"
                            />
                            <HookFormTextarea
                                className="max-h-48 min-h-28 [overflow-wrap:anywhere]"
                                label={copy.messageLabel}
                                name="message"
                                placeholder={copy.messagePlaceholder}
                                required
                            />
                        </FormContainer>
                        <div className="mt-4 flex flex-col gap-2 text-muted-foreground text-sm">
                            <p>
                                {copy.disclosure}{" "}
                                <span
                                    className="font-mono text-xs [overflow-wrap:anywhere]"
                                    translate="no"
                                >
                                    {page}
                                </span>
                            </p>
                            {supportHref && (
                                <p>
                                    {copy.supportPrompt}{" "}
                                    <a
                                        className="pressable inline-block rounded-sm underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/40"
                                        href={supportHref}
                                        rel="noreferrer"
                                        target="_blank"
                                    >
                                        {
                                            dictionary.apps.app.shared
                                                .profileDropdown.helpAndContact
                                        }
                                    </a>
                                    .
                                </p>
                            )}
                        </div>
                        <AlertDialogFooter className="mt-4">
                            <Button
                                onClick={() => onOpenChange(false)}
                                type="button"
                                variant="outline"
                            >
                                {copy.cancel}
                            </Button>
                            <Button
                                disabled={isImpersonating}
                                loading={sendFeedback.isPending}
                                type="submit"
                            >
                                {copy.submit}
                            </Button>
                        </AlertDialogFooter>
                    </form>
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

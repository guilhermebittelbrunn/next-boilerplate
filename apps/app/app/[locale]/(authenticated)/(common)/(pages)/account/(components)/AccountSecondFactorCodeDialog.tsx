"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormInputOTP } from "@repo/design-system/components/form/hookform/hookformInputOtp";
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
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { type ReactNode, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import {
    buildSecondFactorCodeSchema,
    SECOND_FACTOR_CODE_LENGTH,
    type SecondFactorCodeFormValues,
} from "../(validations)/secondFactorCodeSchema";
import {
    AccountRecentSignInNotice,
    RECENT_SIGN_IN_REQUIRED_CODE,
} from "./AccountRecentSignInNotice";

type AccountSecondFactorCodeDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    codeLabel: string;
    confirmLabel: string;
    accepts: "authenticator" | "any";
    isPending: boolean;
    disabled?: boolean;
    destructive?: boolean;
    onSubmit: (code: string) => Promise<unknown>;
    /** Replaces the form once the submission succeeds, e.g. with the new recovery codes. */
    result?: ReactNode;
};

const EMPTY_VALUES: SecondFactorCodeFormValues = { code: "" };

export function AccountSecondFactorCodeDialog({
    open,
    onOpenChange,
    title,
    description,
    codeLabel,
    confirmLabel,
    accepts,
    isPending,
    disabled = false,
    destructive = false,
    onSubmit,
    result,
}: AccountSecondFactorCodeDialogProps) {
    const { dictionary, locale } = getDictionary();
    const secondFactorCopy =
        dictionary.apps.app.pages.common.account.security.secondFactor;
    const schema = useMemo(
        () => buildSecondFactorCodeSchema(dictionary, accepts),
        [dictionary, accepts]
    );
    const form = useForm<SecondFactorCodeFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_VALUES,
    });

    const [needsRecentSignIn, setNeedsRecentSignIn] = useState(false);

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            form.reset(EMPTY_VALUES);
            setNeedsRecentSignIn(false);
        }
        onOpenChange(nextOpen);
    };

    // Radix's AlertDialog sends the opening focus to an AlertDialogCancel, and this
    // dialog has none, so the code field would be left without focus.
    const handleOpenAutoFocus = (event: Event) => {
        event.preventDefault();
        form.setFocus("code");
    };

    const body = () => {
        if (result) {
            return result;
        }
        if (needsRecentSignIn) {
            return (
                <AccountRecentSignInNotice
                    onCancel={() => handleOpenChange(false)}
                />
            );
        }
        return (
            <Form {...form}>
                <form
                    className="flex w-full flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit(submit)}
                >
                    {accepts === "authenticator" ? (
                        <HookFormInputOTP
                            label={codeLabel}
                            length={SECOND_FACTOR_CODE_LENGTH}
                            name="code"
                        />
                    ) : (
                        <HookFormInput
                            autoCapitalize="characters"
                            autoComplete="one-time-code"
                            label={codeLabel}
                            name="code"
                            spellCheck={false}
                        />
                    )}
                    <AlertDialogFooter>
                        <Button
                            onClick={() => handleOpenChange(false)}
                            type="button"
                            variant="outline"
                        >
                            {secondFactorCopy.cancel}
                        </Button>
                        <Button
                            disabled={disabled}
                            loading={isPending}
                            type="submit"
                            variant={destructive ? "destructive" : "default"}
                        >
                            {confirmLabel}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </Form>
        );
    };

    const submit = async (values: SecondFactorCodeFormValues) => {
        try {
            await onSubmit(values.code.trim());
            form.reset(EMPTY_VALUES);
        } catch (error) {
            if (apiErrorCodeOf(error) === RECENT_SIGN_IN_REQUIRED_CODE) {
                setNeedsRecentSignIn(true);
                return;
            }
            form.setError("code", {
                message: handleClientError(new FormattedError(error, locale)),
            });
            form.setFocus("code", { shouldSelect: true });
        }
    };

    return (
        <AlertDialog onOpenChange={handleOpenChange} open={open}>
            <AlertDialogContent onOpenAutoFocus={handleOpenAutoFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    {result || needsRecentSignIn ? null : (
                        <AlertDialogDescription>
                            {description}
                        </AlertDialogDescription>
                    )}
                </AlertDialogHeader>
                {body()}
            </AlertDialogContent>
        </AlertDialog>
    );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormInputOTP } from "@repo/design-system/components/form/hookform/hookformInputOtp";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import {
    Button,
    buttonVariants,
} from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountSecondFactorSetupDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { CopyIcon, ExternalLinkIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { useAccountSecondFactorMutations } from "../(hooks)/useAccountSecondFactorMutations";
import {
    buildSecondFactorCodeSchema,
    SECOND_FACTOR_CODE_LENGTH,
    type SecondFactorCodeFormValues,
} from "../(validations)/secondFactorCodeSchema";
import {
    AccountRecentSignInNotice,
    RECENT_SIGN_IN_REQUIRED_CODE,
} from "./AccountRecentSignInNotice";
import { AccountRecoveryCodes } from "./AccountRecoveryCodes";

type SetupStep =
    | { name: "secret" }
    | { name: "code" }
    | { name: "recovery"; codes: string[] };

type AccountSecondFactorSetupDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const SECRET_GROUP = /.{1,4}/g;

/** Groups of four, as authenticator apps print them, so the key is easier to type. */
function groupSecret(secret: string): string {
    return secret.match(SECRET_GROUP)?.join(" ") ?? secret;
}

const EMPTY_VALUES: SecondFactorCodeFormValues = { code: "" };

export function AccountSecondFactorSetupDialog({
    open,
    onOpenChange,
}: AccountSecondFactorSetupDialogProps) {
    const { dictionary, locale } = getDictionary();
    const { successAlert } = useAlert();
    const secondFactorCopy =
        dictionary.apps.app.pages.common.account.security.secondFactor;
    const setupCopy = secondFactorCopy.setup;
    const { startSetupMutation, enableMutation } =
        useAccountSecondFactorMutations();
    const [step, setStep] = useState<SetupStep>({ name: "secret" });
    const titleRef = useRef<HTMLHeadingElement>(null);
    const [setup, setSetup] = useState<AccountSecondFactorSetupDTO | null>(
        null
    );

    const schema = useMemo(
        () => buildSecondFactorCodeSchema(dictionary, "authenticator"),
        [dictionary]
    );
    const form = useForm<SecondFactorCodeFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_VALUES,
    });

    const { mutate: startSetup, reset: resetSetup } = startSetupMutation;
    useEffect(() => {
        if (!open) {
            return;
        }
        setStep({ name: "secret" });
        setSetup(null);
        form.reset(EMPTY_VALUES);
        startSetup(undefined, { onSuccess: setSetup });
        return () => resetSetup();
    }, [open, startSetup, resetSetup, form]);

    // The dialog opens while the key is still loading, with nothing focusable inside, so
    // Radix would leave focus on the button behind the overlay. The title takes it instead.
    const handleOpenAutoFocus = (event: Event) => {
        event.preventDefault();
        titleRef.current?.focus();
    };

    // The recovery codes are never shown again, so the dialog only closes through "Done".
    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen && step.name === "recovery") {
            return;
        }
        onOpenChange(nextOpen);
    };

    const copySecret = async () => {
        if (!setup) {
            return;
        }
        await navigator.clipboard.writeText(setup.secret);
        successAlert(setupCopy.stepSecret.copied);
    };

    const confirmCode = (values: SecondFactorCodeFormValues) =>
        enableMutation.mutate(
            { code: values.code.trim() },
            {
                onSuccess: ({ recoveryCodes }) =>
                    setStep({ name: "recovery", codes: recoveryCodes }),
                onError: (error) => {
                    form.setError("code", {
                        message: handleClientError(
                            new FormattedError(error, locale)
                        ),
                    });
                    form.setFocus("code", { shouldSelect: true });
                },
            }
        );

    const setupLoadError = startSetupMutation.error
        ? handleClientError(
              new FormattedError(startSetupMutation.error, locale)
          )
        : null;

    const secretStep = () => {
        if (
            apiErrorCodeOf(startSetupMutation.error) ===
            RECENT_SIGN_IN_REQUIRED_CODE
        ) {
            return (
                <AccountRecentSignInNotice
                    onCancel={() => onOpenChange(false)}
                />
            );
        }
        if (setupLoadError) {
            return (
                <LoadErrorState
                    message={setupLoadError}
                    onRetry={() =>
                        startSetup(undefined, { onSuccess: setSetup })
                    }
                    retrying={startSetupMutation.isPending}
                />
            );
        }
        if (!setup) {
            return <Skeleton className="h-24 w-full rounded-lg" />;
        }
        return (
            <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                    <span className="font-medium text-sm">
                        {setupCopy.stepSecret.keyLabel}
                    </span>
                    <code
                        className="select-all break-all rounded-lg bg-muted px-3 py-2.5 font-mono text-sm tabular-nums"
                        translate="no"
                    >
                        {groupSecret(setup.secret)}
                    </code>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        onClick={copySecret}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        <CopyIcon aria-hidden className="size-4" />
                        {setupCopy.stepSecret.copy}
                    </Button>
                    <a
                        className={buttonVariants({
                            size: "sm",
                            variant: "outline",
                        })}
                        href={setup.otpauthUri}
                    >
                        <ExternalLinkIcon aria-hidden className="size-4" />
                        {setupCopy.stepSecret.openApp}
                    </a>
                </div>
                <AlertDialogFooter>
                    <Button
                        onClick={() => onOpenChange(false)}
                        type="button"
                        variant="outline"
                    >
                        {secondFactorCopy.cancel}
                    </Button>
                    <Button
                        onClick={() => setStep({ name: "code" })}
                        type="button"
                    >
                        {setupCopy.stepSecret.next}
                    </Button>
                </AlertDialogFooter>
            </div>
        );
    };

    const descriptionOf = (current: SetupStep): string => {
        if (current.name === "secret") {
            return setupCopy.stepSecret.description;
        }
        if (current.name === "code") {
            return setupCopy.stepCode.description;
        }
        return setupCopy.stepRecovery.description;
    };

    return (
        <AlertDialog onOpenChange={handleOpenChange} open={open}>
            <AlertDialogContent
                onEscapeKeyDown={(event) => {
                    if (step.name === "recovery") {
                        event.preventDefault();
                    }
                }}
                onOpenAutoFocus={handleOpenAutoFocus}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle
                        className="outline-none"
                        ref={titleRef}
                        tabIndex={-1}
                    >
                        {step.name === "recovery"
                            ? setupCopy.stepRecovery.title
                            : setupCopy.title}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {descriptionOf(step)}
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {step.name === "secret" ? secretStep() : null}

                {step.name === "code" ? (
                    <Form {...form}>
                        <form
                            className="flex w-full flex-col gap-4"
                            noValidate
                            onSubmit={form.handleSubmit(confirmCode)}
                        >
                            <HookFormInputOTP
                                autoFocus
                                label={setupCopy.stepCode.codeLabel}
                                length={SECOND_FACTOR_CODE_LENGTH}
                                name="code"
                            />
                            <AlertDialogFooter>
                                <Button
                                    onClick={() => onOpenChange(false)}
                                    type="button"
                                    variant="outline"
                                >
                                    {secondFactorCopy.cancel}
                                </Button>
                                <Button
                                    loading={enableMutation.isPending}
                                    type="submit"
                                >
                                    {setupCopy.stepCode.confirm}
                                </Button>
                            </AlertDialogFooter>
                        </form>
                    </Form>
                ) : null}

                {step.name === "recovery" ? (
                    <AccountRecoveryCodes
                        codes={step.codes}
                        onDone={() => onOpenChange(false)}
                    />
                ) : null}
            </AlertDialogContent>
        </AlertDialog>
    );
}

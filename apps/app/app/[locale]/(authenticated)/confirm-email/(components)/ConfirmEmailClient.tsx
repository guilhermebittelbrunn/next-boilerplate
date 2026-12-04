"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAuthActions } from "@repo/auth/provider";
import { HookFormInputOTP } from "@repo/design-system/components/form/hookform/hookformInputOtp";
import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import {
    VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS,
    VERIFICATION_CODE_TTL_MINUTES,
} from "@repo/shared/utils/helpers/emailVerificationCode";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PreferenceControls } from "@/shared/components/ui/PreferenceControls";
import {
    useEmailVerificationCodeMutations,
    useEmailVerificationCodeStatus,
} from "../(hooks)/useEmailVerificationCode";
import {
    buildConfirmEmailCodeSchema,
    CONFIRM_EMAIL_CODE_LENGTH,
    type ConfirmEmailCodeFormValues,
} from "../(validations)/confirmEmailCodeSchema";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;

type ConfirmEmailClientProps = {
    maskedEmail: string;
    destination: string;
    dataRights?: ReactNode;
};

/**
 * Seconds until `target`, or null before the first client tick: the server and the browser
 * read different clocks, so the countdown only starts after hydration.
 */
function useSecondsUntil(target: string | null | undefined): number | null {
    const [now, setNow] = useState<number | null>(null);

    useEffect(() => {
        setNow(Date.now());
        if (!target) {
            return;
        }
        const timer = setInterval(() => setNow(Date.now()), MS_PER_SECOND);
        return () => clearInterval(timer);
    }, [target]);

    if (!target) {
        return 0;
    }
    if (now === null) {
        return null;
    }
    return Math.max(
        0,
        Math.ceil((new Date(target).getTime() - now) / MS_PER_SECOND)
    );
}

export function ConfirmEmailClient({
    maskedEmail,
    destination,
    dataRights,
}: ConfirmEmailClientProps) {
    const { dictionary } = getDictionary();
    const codeCopy = dictionary.apps.app.pages.emailVerification.code;
    const sendLimitMessage =
        dictionary.packages.utils.apiErrors.EMAIL_VERIFICATION_CODE_SEND_LIMIT;
    const { signOut } = useAuthActions();
    const {
        data: status,
        isLoading,
        isError,
        isFetching,
        refetch,
    } = useEmailVerificationCodeStatus();

    const schema = useMemo(
        () => buildConfirmEmailCodeSchema(dictionary),
        [dictionary]
    );
    const form = useForm<ConfirmEmailCodeFormValues>({
        resolver: zodResolver(schema),
        defaultValues: { code: "" },
    });

    const { sendCodeMutation, confirmCodeMutation } =
        useEmailVerificationCodeMutations({
            onInvalidCode: (message) => {
                form.setValue("code", "");
                form.setError("code", { message });
                form.setFocus("code");
            },
        });

    // Refs, not `isPending`: two clicks in the same frame both read the render in which
    // the mutation had not started yet.
    const sendInFlightRef = useRef(false);
    const confirmInFlightRef = useRef(false);

    const secondsUntilResend = useSecondsUntil(status?.resendAvailableAt);
    const canSend = secondsUntilResend === 0 && !sendCodeMutation.isPending;

    useEffect(() => {
        if (status && !status.required) {
            window.location.replace(destination);
        }
    }, [status, destination]);

    const sendCode = () => {
        if (sendInFlightRef.current || !canSend) {
            return;
        }
        sendInFlightRef.current = true;
        sendCodeMutation.mutate(undefined, {
            onSettled: () => {
                sendInFlightRef.current = false;
            },
            onSuccess: () => form.reset({ code: "" }),
        });
    };

    const confirmCode = ({ code }: ConfirmEmailCodeFormValues) => {
        if (confirmInFlightRef.current) {
            return;
        }
        confirmInFlightRef.current = true;
        confirmCodeMutation.mutate(code.trim(), {
            onSuccess: () => window.location.replace(destination),
            onError: () => {
                confirmInFlightRef.current = false;
            },
        });
    };

    // A wait longer than the resend interval can only come from the hourly or the daily ceiling.
    const sendLimitReached =
        secondsUntilResend !== null &&
        secondsUntilResend > VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS;

    const countdownLabel = (seconds: number) => {
        if (seconds > SECONDS_PER_HOUR) {
            return codeCopy.resendInHours.replace(
                "{hours}",
                String(Math.ceil(seconds / SECONDS_PER_HOUR))
            );
        }
        if (seconds > SECONDS_PER_MINUTE) {
            return codeCopy.resendInMinutes.replace(
                "{minutes}",
                String(Math.ceil(seconds / SECONDS_PER_MINUTE))
            );
        }
        return codeCopy.resendIn.replace("{seconds}", String(seconds));
    };

    const resendLabel =
        secondsUntilResend && secondsUntilResend > 0
            ? countdownLabel(secondsUntilResend)
            : codeCopy.resend;

    const sendLimitHint = sendLimitReached ? (
        <p className="text-pretty text-muted-foreground text-xs">
            {sendLimitMessage}
        </p>
    ) : null;

    const renderBody = () => {
        if (isLoading) {
            return <FormSkeleton columns={1} fields={1} />;
        }

        if (isError || !status) {
            return (
                <LoadErrorState
                    className="bg-transparent px-0 py-6 shadow-none"
                    message={codeCopy.loadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            );
        }

        if (!status.pending) {
            return (
                <div className="flex flex-col gap-6">
                    <p className="text-pretty text-muted-foreground text-sm [overflow-wrap:anywhere]">
                        {codeCopy.noCodeDescription.replace(
                            "{email}",
                            maskedEmail
                        )}
                    </p>
                    <Button
                        className="w-full tabular-nums"
                        disabled={!canSend}
                        loading={sendCodeMutation.isPending}
                        onClick={sendCode}
                        type="button"
                    >
                        {secondsUntilResend && secondsUntilResend > 0
                            ? resendLabel
                            : codeCopy.send}
                    </Button>
                    {sendLimitHint}
                </div>
            );
        }

        return (
            <div className="flex flex-col gap-6">
                <p className="text-pretty text-muted-foreground text-sm [overflow-wrap:anywhere]">
                    {codeCopy.description.replace("{email}", maskedEmail)}
                </p>
                <Form {...form}>
                    <form
                        className="flex w-full flex-col gap-2"
                        noValidate
                        onSubmit={form.handleSubmit(confirmCode)}
                    >
                        <HookFormInputOTP
                            label={codeCopy.fieldLabel}
                            length={CONFIRM_EMAIL_CODE_LENGTH}
                            name="code"
                        />
                        <p className="text-muted-foreground text-xs">
                            {codeCopy.expiryHint.replace(
                                "{minutes}",
                                String(VERIFICATION_CODE_TTL_MINUTES)
                            )}
                        </p>
                        <Footer
                            className="mt-4"
                            confirmLabel={codeCopy.confirm}
                            isLoading={confirmCodeMutation.isPending}
                            showBack={false}
                            sticky={false}
                        />
                    </form>
                </Form>
                <Button
                    className="self-start tabular-nums"
                    disabled={!canSend}
                    loading={sendCodeMutation.isPending}
                    onClick={sendCode}
                    size="sm"
                    type="button"
                    variant="ghost"
                >
                    {resendLabel}
                </Button>
                {sendLimitHint}
            </div>
        );
    };

    return (
        <main className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-10 sm:px-8">
            <div className="flex w-full max-w-[440px] flex-col gap-6">
                <header className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-col gap-1">
                        <h1 className="text-balance font-semibold text-base tracking-tight">
                            {codeCopy.title}
                        </h1>
                    </div>
                    <PreferenceControls />
                </header>
                <Card className="gap-6 p-6 sm:p-8">{renderBody()}</Card>
                {dataRights}
                <Button
                    className="self-center"
                    disabled={signOut.isPending}
                    onClick={() => signOut.mutate()}
                    type="button"
                    variant="link"
                >
                    {codeCopy.signOut}
                </Button>
            </div>
        </main>
    );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import useAuth from "@repo/auth/provider";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormInputOTP } from "@repo/design-system/components/form/hookform/hookformInputOtp";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { ShieldCheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { FullScreenLoader } from "@/shared/components/ui/FullScreenLoader";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { AuthCard } from "../../../components/AuthCard";
import {
    buildSecondFactorSchema,
    SECOND_FACTOR_CODE_LENGTH,
    type SecondFactorFormValues,
    type SecondFactorMode,
} from "../validations/secondFactorSchema";

/** Refusals that end the pending sign-in: there is nothing left to answer for. */
const SIGN_IN_ENDED_CODES = new Set([
    "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS",
    "AUTH_SESSION_REVOKED",
    "AUTH_INVALID_TOKEN",
]);

const EMPTY_VALUES: SecondFactorFormValues = { code: "" };

async function authorizeWithCurrentUser(user: {
    getIdToken: () => Promise<string>;
}): Promise<void> {
    apiClient.setAuthorizationHeader(await user.getIdToken());
}

/**
 * The first factor already happened: the Firebase user is signed in on this browser, and
 * the API refuses its session until the code is accepted. Only then is the session
 * cookie written.
 */
export function SecondFactorChallenge() {
    const { dictionary, locale } = getDictionary();
    const challengeCopy = dictionary.apps.app.pages.signIn.secondFactor;
    const { errorAlert } = useAlert();
    const router = useRouter();
    const { user, loading, completeSecondFactor, signOut } = useAuth();
    const [mode, setMode] = useState<SecondFactorMode>("authenticator");

    const schema = useMemo(
        () => buildSecondFactorSchema(dictionary, mode),
        [dictionary, mode]
    );
    const form = useForm<SecondFactorFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_VALUES,
    });

    useEffect(() => {
        if (!(loading || user)) {
            router.replace(`/${locale}/sign-in`);
        }
    }, [loading, user, locale, router]);

    const formatError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    const verify = useMutation({
        mutationFn: async (code: string) => {
            if (!user) {
                return;
            }
            await authorizeWithCurrentUser(user);
            await apiClient.authApi.verifySecondFactor(
                mode === "authenticator" ? { code } : { recoveryCode: code }
            );
            await completeSecondFactor();
        },
        onError: (error) => {
            if (SIGN_IN_ENDED_CODES.has(apiErrorCodeOf(error) ?? "")) {
                errorAlert(formatError(error));
                signOut.mutate();
                return;
            }
            form.setError("code", { message: formatError(error) });
            form.setFocus("code", { shouldSelect: true });
        },
    });

    const cancel = useMutation({
        mutationFn: async () => {
            if (user) {
                await authorizeWithCurrentUser(user).catch(() => null);
                await apiClient.authApi.endSession().catch(() => null);
            }
        },
        onSettled: () => signOut.mutate(),
    });

    const switchMode = () => {
        setMode((current) =>
            current === "authenticator" ? "recovery" : "authenticator"
        );
        form.reset(EMPTY_VALUES);
    };

    if (loading || !user) {
        return <FullScreenLoader />;
    }

    const busy = verify.isPending || cancel.isPending || signOut.isPending;

    return (
        <AuthCard
            description={
                mode === "authenticator"
                    ? challengeCopy.description
                    : challengeCopy.recoveryDescription
            }
            footer={
                <Button
                    disabled={busy}
                    loading={cancel.isPending}
                    onClick={() => cancel.mutate()}
                    type="button"
                    variant="link"
                >
                    {challengeCopy.cancel}
                </Button>
            }
            icon={ShieldCheckIcon}
            title={challengeCopy.title}
        >
            <Form {...form}>
                <form
                    className="flex flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit((values) =>
                        verify.mutate(values.code.trim())
                    )}
                >
                    {mode === "authenticator" ? (
                        <HookFormInputOTP
                            autoFocus
                            label={challengeCopy.codeLabel}
                            length={SECOND_FACTOR_CODE_LENGTH}
                            name="code"
                        />
                    ) : (
                        <HookFormInput
                            autoCapitalize="characters"
                            autoComplete="off"
                            autoFocus
                            label={challengeCopy.recoveryCodeLabel}
                            name="code"
                            placeholder={challengeCopy.recoveryCodePlaceholder}
                            spellCheck={false}
                        />
                    )}
                    <Button
                        className="mt-2 w-full"
                        disabled={busy}
                        loading={verify.isPending}
                        size="lg"
                        type="submit"
                    >
                        {challengeCopy.submit}
                    </Button>
                    <Button
                        className="self-center"
                        disabled={busy}
                        onClick={switchMode}
                        size="sm"
                        type="button"
                        variant="link"
                    >
                        {mode === "authenticator"
                            ? challengeCopy.useRecoveryCode
                            : challengeCopy.useAuthenticatorCode}
                    </Button>
                </form>
            </Form>
        </AuthCard>
    );
}

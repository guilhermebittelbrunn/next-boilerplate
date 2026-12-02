"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import { isNewAccount } from "@repo/auth/client";
import useAuth from "@repo/auth/provider";
import {
    HookFormInput,
    HookFormInputPassword,
} from "@repo/design-system/components/form/hookform";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { SignUpRequest } from "@repo/sdk/src/actions/auth/action";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { FcGoogle } from "react-icons/fc";
import { env } from "@/env";
import { apiClient } from "@/shared/lib/client";
import {
    buildSignUpSchema,
    type SignUpFormValues,
} from "../validations/signUp";

const TRAILING_SLASHES = /\/+$/;

type SignUpFormClientProps = {
    readonly available: boolean;
};

export const SignUpFormClient = ({ available }: SignUpFormClientProps) => {
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const { errorAlert } = useAlert();
    const { signIn, signInWithGoogle, loading: authLoading, user } = useAuth();
    const trackEvent = useAnalyticsEvent();

    const confirmEmailUrl = env.NEXT_PUBLIC_APP_URL
        ? `${env.NEXT_PUBLIC_APP_URL.replace(TRAILING_SLASHES, "")}/${locale}/confirm-email`
        : null;

    const createAccount = useMutation({
        mutationFn: (credentials: SignUpRequest) =>
            apiClient.authApi.signUp({ ...credentials, locale }),
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSuccess: (created, credentials) => {
            trackEvent(ANALYTICS_EVENT.signUp, { method: "email" });
            signIn.mutate(
                { email: credentials.email, password: credentials.password },
                {
                    // The code screen lives in the app. Without its address the visitor
                    // stays here and meets that screen on the first visit to the panel.
                    onSuccess: () => {
                        if (
                            created.emailVerificationRequired &&
                            confirmEmailUrl
                        ) {
                            window.location.assign(confirmEmailUrl);
                        }
                    },
                }
            );
        },
    });

    const schema = useMemo(() => buildSignUpSchema(dictionary), [dictionary]);

    const form = useForm<SignUpFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            password: "",
            confirmPassword: "",
        },
    });

    useEffect(() => {
        if (!authLoading && user) {
            router.push(`/${locale}`);
        }
    }, [user, authLoading, router, locale]);

    const isSubmitting =
        createAccount.isPending ||
        signIn.isPending ||
        signInWithGoogle.isPending;

    const onSubmit = (data: SignUpFormValues) => {
        createAccount.mutate({ email: data.email, password: data.password });
    };

    // The auth provider's own `onError` already alerts the visitor; the catch only keeps
    // the rejection from going unhandled.
    const handleGoogleSignIn = async () => {
        const credential = await signInWithGoogle
            .mutateAsync()
            .catch(() => null);
        if (credential && isNewAccount(credential)) {
            trackEvent(ANALYTICS_EVENT.signUp, { method: "google" });
        }
    };

    // If user is already logged in, redirect (will redirect via useEffect)
    // But still show the form briefly to avoid flash
    if (user && !authLoading) {
        return null;
    }

    return (
        <div className="flex min-h-[calc(100vh-20rem)] items-center justify-center px-4 py-20 md:px-2">
            <div className="w-full max-w-md space-y-7 rounded-xl bg-card p-6 shadow-card sm:p-8">
                <div className="space-y-2">
                    <h1 className="font-semibold text-2xl tracking-tight">
                        {dictionary.apps.web.pages.signUp.meta.title}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {dictionary.apps.web.pages.signUp.createYourAccount}
                    </p>
                </div>

                {available ? (
                    <>
                        <Form {...form}>
                            <form
                                className="space-y-4"
                                noValidate
                                onSubmit={form.handleSubmit(onSubmit)}
                            >
                                <HookFormInput
                                    label={
                                        dictionary.apps.web.pages.signUp.form
                                            .email
                                    }
                                    name="email"
                                    placeholder={
                                        dictionary.apps.web.pages.signUp.form
                                            .emailPlaceholder
                                    }
                                    type="email"
                                />

                                <HookFormInputPassword
                                    label={
                                        dictionary.apps.web.pages.signUp.form
                                            .password
                                    }
                                    name="password"
                                    placeholder={
                                        dictionary.apps.web.pages.signUp.form
                                            .passwordPlaceholder
                                    }
                                    type="password"
                                />

                                <HookFormInputPassword
                                    label={
                                        dictionary.apps.web.pages.signUp.form
                                            .confirmPassword
                                    }
                                    name="confirmPassword"
                                    placeholder={
                                        dictionary.apps.web.pages.signUp.form
                                            .passwordPlaceholder
                                    }
                                    type="password"
                                />

                                <Button
                                    className="w-full"
                                    disabled={isSubmitting}
                                    type="submit"
                                >
                                    {
                                        dictionary.apps.web.pages.signUp.form
                                            .submit
                                    }
                                </Button>
                            </form>
                        </Form>

                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-card px-2 text-muted-foreground">
                                    {
                                        dictionary.apps.web.pages.signUp
                                            .orContinueWith
                                    }
                                </span>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col gap-2">
                        <h2 className="font-semibold text-lg tracking-tight">
                            {dictionary.apps.web.pages.signUp.unavailable.title}
                        </h2>
                        <p className="text-muted-foreground text-sm">
                            {
                                dictionary.apps.web.pages.signUp.unavailable
                                    .description
                            }
                        </p>
                    </div>
                )}

                <Button
                    className="w-full"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    type="button"
                    variant="outline"
                >
                    <FcGoogle />
                    {dictionary.apps.web.pages.signUp.googleSignIn}
                </Button>

                <div className="text-center text-sm">
                    <span className="text-muted-foreground">
                        {dictionary.apps.web.pages.signUp.alreadyHaveAccount}
                    </span>
                    <Link
                        className="text-primary hover:underline"
                        href={`/${locale}/sign-in`}
                    >
                        {dictionary.apps.web.pages.signUp.signIn}
                    </Link>
                </div>
            </div>
        </div>
    );
};

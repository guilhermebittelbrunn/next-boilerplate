"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import { isNewAccount } from "@repo/auth/client";
import {
    PASSWORD_SIGN_IN_METHOD,
    type SignInMethod,
} from "@repo/auth/last-sign-in-method";
import useAuth from "@repo/auth/provider";
import { GOOGLE_PROVIDER_ID } from "@repo/auth/providers";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { FcGoogle } from "react-icons/fc";
import { env } from "@/env";
import { resolvePanelHomeHref } from "@/shared/lib/pricingCta";
import {
    buildSignInSchema,
    type SignInFormValues,
} from "../validations/signInSchema";
import { LastUsedBadge } from "./LastUsedBadge";

const TRAILING_SLASHES = /\/+$/;

type SignInFormClientProps = {
    readonly lastSignInMethod?: SignInMethod | null;
};

export const SignInFormClient = ({
    lastSignInMethod = null,
}: SignInFormClientProps) => {
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const { signIn, signInWithGoogle, user, loading: authLoading } = useAuth();
    const signInStartedHereRef = useRef(false);
    const trackEvent = useAnalyticsEvent();

    const isLoading = signIn.isPending || signInWithGoogle.isPending;
    const forgotPasswordUrl = env.NEXT_PUBLIC_APP_URL
        ? `${env.NEXT_PUBLIC_APP_URL.replace(TRAILING_SLASHES, "")}/${locale}/forgot-password`
        : null;

    const schema = useMemo(() => buildSignInSchema(dictionary), [dictionary]);

    const form = useForm<SignInFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            password: "",
        },
    });

    useEffect(() => {
        if (!user) {
            signInStartedHereRef.current = false;
        }
    }, [user]);

    // A sign-in started on this screen is navigated by the auth provider, which honours
    // `?redirect=`; only a visitor who arrives already signed in is sent on from here. The
    // landing keeps no session outside this segment, so that visitor goes to the panel.
    useEffect(() => {
        if (authLoading || !user || signInStartedHereRef.current) {
            return;
        }
        const panelHome = resolvePanelHomeHref({
            appUrl: env.NEXT_PUBLIC_APP_URL,
            locale,
        });
        if (panelHome) {
            window.location.assign(panelHome);
            return;
        }
        router.push(`/${locale}`);
    }, [user, authLoading, router, locale]);

    if (user && !(authLoading || signInWithGoogle.isPending)) {
        return null;
    }

    return (
        <div className="flex min-h-[calc(100vh-20rem)] items-center justify-center px-4 py-20 md:px-2">
            <div className="w-full max-w-md space-y-7 rounded-xl bg-card p-6 shadow-card sm:p-8">
                <div className="space-y-2">
                    <h1 className="font-semibold text-2xl tracking-tight">
                        {dictionary.apps.web.pages.signIn.meta.title}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {dictionary.apps.web.pages.signIn.enterWithYourAccount}
                    </p>
                </div>

                <Form {...form}>
                    <form
                        className="space-y-4"
                        noValidate
                        onSubmit={form.handleSubmit((data) => {
                            signInStartedHereRef.current = true;
                            signIn.mutate(
                                { ...data },
                                {
                                    onError: (error) =>
                                        form.setError("root", {
                                            message: handleClientError(
                                                new FormattedError(
                                                    error,
                                                    locale
                                                )
                                            ),
                                        }),
                                }
                            );
                        })}
                    >
                        <HookFormInput
                            autoComplete="email"
                            label={dictionary.apps.web.pages.signIn.form.email}
                            name="email"
                            placeholder={
                                dictionary.apps.web.pages.signIn.form
                                    .emailPlaceholder
                            }
                            spellCheck={false}
                            type="email"
                        />

                        <HookFormInputPassword
                            autoComplete="current-password"
                            label={
                                dictionary.apps.web.pages.signIn.form.password
                            }
                            name="password"
                            placeholder={
                                dictionary.apps.web.pages.signIn.form
                                    .passwordPlaceholder
                            }
                        />

                        {form.formState.errors.root?.message ? (
                            <p
                                className="text-destructive text-sm"
                                role="alert"
                            >
                                {form.formState.errors.root.message}
                            </p>
                        ) : null}

                        <Button
                            className="relative w-full"
                            disabled={isLoading}
                            loading={isLoading}
                            type="submit"
                        >
                            {dictionary.apps.web.pages.signIn.form.submit}
                            {lastSignInMethod === PASSWORD_SIGN_IN_METHOD ? (
                                <LastUsedBadge />
                            ) : null}
                        </Button>
                    </form>
                </Form>

                <div className="flex items-center gap-3 text-muted-foreground text-xs">
                    <span aria-hidden className="h-px flex-1 bg-border" />
                    <span>
                        {dictionary.apps.web.pages.signIn.orContinueWith}
                    </span>
                    <span aria-hidden className="h-px flex-1 bg-border" />
                </div>

                <Button
                    className="relative w-full"
                    disabled={isLoading}
                    onClick={() => {
                        signInStartedHereRef.current = true;
                        signInWithGoogle.mutate(undefined, {
                            onSuccess: (credential) => {
                                if (isNewAccount(credential)) {
                                    trackEvent(ANALYTICS_EVENT.signUp, {
                                        method: "google",
                                    });
                                }
                            },
                        });
                    }}
                    type="button"
                    variant="outline"
                >
                    <FcGoogle />
                    {dictionary.apps.web.pages.signIn.googleSignIn}
                    {lastSignInMethod === GOOGLE_PROVIDER_ID ? (
                        <LastUsedBadge />
                    ) : null}
                </Button>

                <div className="space-y-2 text-center text-sm">
                    {forgotPasswordUrl ? (
                        <p>
                            <a
                                className="text-primary hover:underline"
                                href={forgotPasswordUrl}
                            >
                                {
                                    dictionary.apps.web.pages.signIn
                                        .forgotPassword
                                }
                            </a>
                        </p>
                    ) : null}
                    <p>
                        <span className="text-muted-foreground">
                            {dictionary.apps.web.pages.signIn.noAccount}
                        </span>
                        <Link
                            className="text-primary hover:underline"
                            href={`/${locale}/sign-up`}
                        >
                            {dictionary.apps.web.pages.signIn.signUp}
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

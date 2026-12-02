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
import {
    HookFormInput,
    HookFormInputPassword,
} from "@repo/design-system/components/form/hookform";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { FcGoogle } from "react-icons/fc";
import { env } from "@/env";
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
    // `?redirect=`; only a visitor who arrives already signed in is sent home from here.
    useEffect(() => {
        if (!authLoading && user && !signInStartedHereRef.current) {
            router.push(`/${locale}`);
        }
    }, [user, authLoading, router, locale]);

    if (user && !authLoading) {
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
                            signIn.mutate({ ...data });
                        })}
                    >
                        <HookFormInput
                            label={dictionary.apps.web.pages.signIn.form.email}
                            name="email"
                            placeholder={
                                dictionary.apps.web.pages.signIn.form
                                    .emailPlaceholder
                            }
                            type="email"
                        />

                        <HookFormInputPassword
                            label={
                                dictionary.apps.web.pages.signIn.form.password
                            }
                            name="password"
                            placeholder={
                                dictionary.apps.web.pages.signIn.form
                                    .passwordPlaceholder
                            }
                        />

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

                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">
                            {dictionary.apps.web.pages.signIn.orContinueWith}
                        </span>
                    </div>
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

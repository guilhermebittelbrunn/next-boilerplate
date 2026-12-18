"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import {
    EMAIL_LINK_SIGN_IN_METHOD,
    PASSWORD_SIGN_IN_METHOD,
    type SignInMethod,
} from "@repo/auth/last-sign-in-method";
import useAuth from "@repo/auth/provider";
import type { SocialProviderId } from "@repo/auth/providers";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { MailIcon } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { FullScreenLoader } from "@/shared/components/ui/FullScreenLoader";
import { useEmailLinkAvailability } from "@/shared/hooks/useEmailLinkSignIn";
import { useSignedInRedirect } from "@/shared/hooks/useSignedInRedirect";
import { withRedirectQuery } from "@/shared/lib/authRedirectLink";
import { commonHomePath } from "@/shared/lib/localePath";
import { resolveAppPostLoginPath } from "@/shared/lib/postLoginNavigation";
import { goToSecondFactor } from "@/shared/lib/secondFactorNavigation";
import { analyticsMethodOf } from "@/shared/lib/signInMethods";
import {
    SecondFactorRequiredError,
    signInWithProviderViaApi,
} from "@/shared/lib/socialSignInApi";
import { AuthActionLink } from "../../components/AuthActionLink";
import { AuthCard } from "../../components/AuthCard";
import { AuthDivider } from "../../components/AuthDivider";
import { authTextLinkClassName } from "../../components/authLink";
import { LastUsedBadge } from "../../components/LastUsedBadge";
import { SocialSignInButtons } from "../../components/SocialSignInButtons";
import {
    buildSignInSchema,
    type SignInFormValues,
} from "../validations/signInSchema";

type SignInFormProps = {
    redirect?: string | null;
    lastSignInMethod?: SignInMethod | null;
};

export const SignInForm = ({
    redirect = null,
    lastSignInMethod = null,
}: SignInFormProps) => {
    const { dictionary, locale } = getDictionary();
    const signInCopy = dictionary.apps.app.pages.signIn;
    const { errorAlert, successAlert } = useAlert();
    const { signIn, user, loading: authLoading } = useAuth();
    const emailLinkAvailability = useEmailLinkAvailability();
    useSignedInRedirect();

    const trackEvent = useAnalyticsEvent();

    const socialSignIn = useMutation({
        mutationFn: (providerId: SocialProviderId) =>
            signInWithProviderViaApi(providerId, {
                onAccountCreated: () =>
                    trackEvent(ANALYTICS_EVENT.signUp, {
                        method: analyticsMethodOf(providerId),
                    }),
            }),
        onError: (error) => {
            if (error instanceof SecondFactorRequiredError) {
                goToSecondFactor(locale);
                return;
            }
            errorAlert(handleClientError(new FormattedError(error, locale)));
        },
        onSuccess: async (result) => {
            successAlert(dictionary.packages.auth.provider.onSuccess);
            const path = await resolveAppPostLoginPath({
                idToken: result.idToken,
                locale,
                fallbackPath: commonHomePath(locale),
            });
            window.location.replace(path);
        },
    });

    const isLoading = signIn.isPending || socialSignIn.isPending;

    const schema = useMemo(() => buildSignInSchema(dictionary), [dictionary]);

    const form = useForm<SignInFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            password: "",
        },
    });

    if (authLoading || user) {
        return <FullScreenLoader />;
    }

    return (
        <AuthCard
            description={signInCopy.enterWithYourAccount}
            footer={
                <p>
                    {signInCopy.noAccount}
                    <Link
                        className={authTextLinkClassName}
                        href={withRedirectQuery(`/${locale}/sign-up`, redirect)}
                    >
                        {signInCopy.signUp}
                    </Link>
                </p>
            }
            title={signInCopy.meta.title}
        >
            <Form {...form}>
                <form
                    className="flex flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit((data) =>
                        signIn.mutate({ ...data })
                    )}
                >
                    <HookFormInput
                        autoComplete="email"
                        label={signInCopy.form.email}
                        name="email"
                        placeholder={signInCopy.form.emailPlaceholder}
                        spellCheck={false}
                        type="email"
                    />

                    <div className="flex flex-col gap-2">
                        <HookFormInputPassword
                            autoComplete="current-password"
                            label={signInCopy.form.password}
                            name="password"
                            placeholder={signInCopy.form.passwordPlaceholder}
                        />
                        <Link
                            className={cn(
                                authTextLinkClassName,
                                "self-end text-sm"
                            )}
                            href={`/${locale}/forgot-password`}
                        >
                            {signInCopy.forgotPassword}
                        </Link>
                    </div>

                    <Button
                        className="relative mt-2 w-full"
                        disabled={isLoading}
                        loading={isLoading}
                        size="lg"
                        type="submit"
                    >
                        {signInCopy.form.submit}
                        {lastSignInMethod === PASSWORD_SIGN_IN_METHOD ? (
                            <LastUsedBadge />
                        ) : null}
                    </Button>
                </form>
            </Form>

            <AuthDivider label={signInCopy.orContinueWith} />

            <div className="flex flex-col gap-2">
                <SocialSignInButtons
                    disabled={isLoading}
                    labels={{
                        "google.com": signInCopy.googleSignIn,
                        "github.com": signInCopy.githubSignIn,
                        "microsoft.com": signInCopy.microsoftSignIn,
                    }}
                    lastUsed={lastSignInMethod}
                    onSelect={(providerId) => socialSignIn.mutate(providerId)}
                    pendingProvider={
                        socialSignIn.isPending
                            ? (socialSignIn.variables ?? null)
                            : null
                    }
                />
                {emailLinkAvailability.data?.enabled ? (
                    <AuthActionLink
                        href={`/${locale}/sign-in/email-link`}
                        variant="outline"
                    >
                        <MailIcon aria-hidden className="size-4" />
                        {signInCopy.emailLink}
                        {lastSignInMethod === EMAIL_LINK_SIGN_IN_METHOD ? (
                            <LastUsedBadge />
                        ) : null}
                    </AuthActionLink>
                ) : null}
            </div>
        </AuthCard>
    );
};

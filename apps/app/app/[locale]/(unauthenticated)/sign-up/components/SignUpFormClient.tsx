/** biome-ignore-all lint/nursery/noShadow: form field names shadow outer scope */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import useAuth from "@repo/auth/provider";
import type { SocialProviderId } from "@repo/auth/providers";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { SignUpRequest } from "@repo/sdk/src/actions/auth/action";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "@repo/shared/utils/helpers/passwordRefusal";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { FullScreenLoader } from "@/shared/components/ui/FullScreenLoader";
import { useSignedInRedirect } from "@/shared/hooks/useSignedInRedirect";
import { withRedirectQuery } from "@/shared/lib/authRedirectLink";
import { apiClient } from "@/shared/lib/client";
import { commonHomePath } from "@/shared/lib/localePath";
import { resolveAppPostLoginPath } from "@/shared/lib/postLoginNavigation";
import { goToSecondFactor } from "@/shared/lib/secondFactorNavigation";
import { analyticsMethodOf } from "@/shared/lib/signInMethods";
import { readPanelSignupOrigin } from "@/shared/lib/signupOrigin";
import {
    SecondFactorRequiredError,
    signInWithProviderViaApi,
} from "@/shared/lib/socialSignInApi";
import { AuthCard } from "../../components/AuthCard";
import { AuthDivider } from "../../components/AuthDivider";
import { authTextLinkClassName } from "../../components/authLink";
import { SocialSignInButtons } from "../../components/SocialSignInButtons";
import {
    buildSignUpSchema,
    type SignUpFormValues,
} from "../validations/signUpSchema";

type SignUpFormClientProps = {
    redirect?: string | null;
    inviteOnly?: boolean;
    waitlistHref?: string | null;
};

export default function SignUpFormClient({
    redirect = null,
    inviteOnly = false,
    waitlistHref = null,
}: SignUpFormClientProps) {
    const { dictionary, locale } = getDictionary();
    const signUpCopy = dictionary.apps.app.pages.signUp;
    const { errorAlert, successAlert } = useAlert();
    const { signIn, loading: authLoading, user } = useAuth();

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

    const schema = useMemo(() => buildSignUpSchema(dictionary), [dictionary]);

    const form = useForm<SignUpFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            password: "",
            confirmPassword: "",
        },
    });

    useSignedInRedirect();

    const createAccount = useMutation({
        mutationFn: (credentials: SignUpRequest) =>
            apiClient.authApi.signUp({
                ...credentials,
                locale,
                signupOrigin: readPanelSignupOrigin(),
            }),
        onError: (error) => {
            if (isPasswordCompromised(error)) {
                showPasswordCompromised(form, error, locale);
                return;
            }
            errorAlert(handleClientError(new FormattedError(error, locale)));
        },
        onSuccess: (_created, credentials) => {
            trackEvent(ANALYTICS_EVENT.signUp, { method: "email" });
            signIn.mutate({
                email: credentials.email,
                password: credentials.password,
            });
        },
    });

    const isSubmitting =
        createAccount.isPending || signIn.isPending || socialSignIn.isPending;

    const onSubmit = (data: SignUpFormValues) => {
        createAccount.mutate({ email: data.email, password: data.password });
    };

    // Already authenticated or still resolving the session: show a loader and let
    // the effect redirect, instead of flashing the sign-up form.
    if (authLoading || user) {
        return <FullScreenLoader />;
    }

    return (
        <AuthCard
            description={
                inviteOnly
                    ? signUpCopy.access.inviteDescription
                    : signUpCopy.createYourAccount
            }
            footer={
                <div className="flex flex-col gap-2">
                    <p>
                        {signUpCopy.alreadyHaveAccount}
                        <Link
                            className={authTextLinkClassName}
                            href={withRedirectQuery(
                                `/${locale}/sign-in`,
                                redirect
                            )}
                        >
                            {signUpCopy.signIn}
                        </Link>
                    </p>
                    {waitlistHref ? (
                        <p>
                            {signUpCopy.access.noInvitation}{" "}
                            <a
                                className={authTextLinkClassName}
                                href={waitlistHref}
                            >
                                {signUpCopy.access.joinWaitlist}
                            </a>
                        </p>
                    ) : null}
                </div>
            }
            title={signUpCopy.meta.title}
        >
            <Form {...form}>
                <form
                    className="flex flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit(onSubmit)}
                >
                    <HookFormInput
                        autoComplete="email"
                        label={signUpCopy.form.email}
                        name="email"
                        placeholder={signUpCopy.form.emailPlaceholder}
                        spellCheck={false}
                        type="email"
                    />

                    <HookFormInputPassword
                        autoComplete="new-password"
                        label={signUpCopy.form.password}
                        name="password"
                        placeholder={signUpCopy.form.passwordPlaceholder}
                        type="password"
                    />

                    <HookFormInputPassword
                        autoComplete="new-password"
                        label={signUpCopy.form.confirmPassword}
                        name="confirmPassword"
                        placeholder={signUpCopy.form.passwordPlaceholder}
                        type="password"
                    />

                    <Button
                        className="mt-2 w-full"
                        disabled={isSubmitting}
                        loading={createAccount.isPending || signIn.isPending}
                        size="lg"
                        type="submit"
                    >
                        {signUpCopy.form.submit}
                    </Button>
                </form>
            </Form>

            <AuthDivider label={signUpCopy.orContinueWith} />

            <div className="flex flex-col gap-2">
                <SocialSignInButtons
                    disabled={isSubmitting}
                    labels={{
                        "google.com": signUpCopy.googleSignIn,
                        "github.com": signUpCopy.githubSignIn,
                        "microsoft.com": signUpCopy.microsoftSignIn,
                    }}
                    onSelect={(providerId) => socialSignIn.mutate(providerId)}
                    pendingProvider={
                        socialSignIn.isPending
                            ? (socialSignIn.variables ?? null)
                            : null
                    }
                />
            </div>
        </AuthCard>
    );
}

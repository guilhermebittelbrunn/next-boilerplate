"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import useAuth, { useAuthActions } from "@repo/auth/provider";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { UserInvitationPreviewDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "@repo/shared/utils/helpers/passwordRefusal";
import {
    CloudOffIcon,
    Link2OffIcon,
    UserRoundCheckIcon,
    UserRoundPlusIcon,
    UserRoundXIcon,
} from "lucide-react";
import { useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { AuthActionLink } from "../../../components/AuthActionLink";
import { AuthCard } from "../../../components/AuthCard";
import { AuthPending } from "../../../components/AuthPending";
import {
    useAcceptUserInvitation,
    useUserInvitationPreview,
} from "../hooks/useUserInvitation";
import {
    type AcceptUserInvitationFormValues,
    buildAcceptUserInvitationSchema,
} from "../validations/acceptUserInvitationSchema";

type UserInvitationAcceptanceProps = {
    readonly token: string | null;
    /** The address of the signed-in account, resolved on the server; `null` without a session. */
    readonly signedInEmail: string | null;
};

const DEAD_LINK_CODE = "USER_INVITATION_INVALID";
/** The preview sends nothing but the token, so a malformed body is a broken link. */
const DEAD_PREVIEW_CODES = [DEAD_LINK_CODE, "VALIDATION_FAILED"];
const EMAIL_IN_USE_CODE = "USERS_AUTH_EMAIL_ALREADY_IN_USE";

function InvalidInvitation() {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.userInvitation;

    return (
        <AuthCard
            description={copy.invalid.body}
            icon={Link2OffIcon}
            title={copy.invalid.title}
            tone="warning"
        >
            <AuthActionLink href={`/${locale}/sign-in`}>
                {copy.accepted.signIn}
            </AuthActionLink>
        </AuthCard>
    );
}

type PasswordFormProps = {
    readonly invitation: UserInvitationPreviewDTO;
    readonly submitting: boolean;
    readonly onSubmit: (
        password: string,
        onPasswordRefused: (error: unknown) => void
    ) => void;
};

function PasswordForm({ invitation, submitting, onSubmit }: PasswordFormProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.userInvitation;
    const formatDateTime = useFormatDisplayDateTime();
    const schema = useMemo(
        () => buildAcceptUserInvitationSchema(dictionary),
        [dictionary]
    );
    const form = useForm<AcceptUserInvitationFormValues>({
        resolver: zodResolver(schema),
        defaultValues: { password: "", confirmPassword: "" },
    });

    return (
        <AuthCard
            description={copy.description}
            icon={UserRoundPlusIcon}
            title={copy.title}
        >
            <div className="flex flex-col gap-1 text-sm">
                <p className="break-words font-medium">{invitation.email}</p>
                <p className="text-muted-foreground">
                    {copy.expiresAt.replace(
                        "{date}",
                        formatDateTime(invitation.expiresAt)
                    )}
                </p>
            </div>
            <Form {...form}>
                <form
                    className="flex flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit(({ password }) =>
                        onSubmit(password, (error) =>
                            showPasswordCompromised(form, error, locale)
                        )
                    )}
                >
                    {/* Password managers pair the new password with this address. */}
                    <input
                        aria-hidden="true"
                        autoComplete="username"
                        className="sr-only"
                        readOnly
                        tabIndex={-1}
                        type="email"
                        value={invitation.email}
                    />
                    <HookFormInputPassword
                        autoComplete="new-password"
                        label={copy.form.password}
                        name="password"
                        placeholder={copy.form.passwordPlaceholder}
                        required
                        type="password"
                    />
                    <HookFormInputPassword
                        autoComplete="new-password"
                        label={copy.form.confirmPassword}
                        name="confirmPassword"
                        required
                        type="password"
                    />
                    <Button
                        className="w-full"
                        loading={submitting}
                        size="lg"
                        type="submit"
                    >
                        {copy.form.submit}
                    </Button>
                </form>
            </Form>
        </AuthCard>
    );
}

/**
 * When the session cookie is refused, the provider signs the person out again and the
 * mutation still settles as a success, so the missing user is what gives it away.
 */
function useSignInFailed(): boolean {
    const { user } = useAuth();
    const { signIn } = useAuthActions();

    return signIn.isError || (signIn.isSuccess && !user);
}

export function UserInvitationAcceptance({
    token,
    signedInEmail,
}: UserInvitationAcceptanceProps) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.userInvitation;
    const { errorAlert } = useAlert();
    const { signIn, signOut } = useAuthActions();
    const signInFailed = useSignInFailed();
    const preview = useUserInvitationPreview(token);
    const acceptMutation = useAcceptUserInvitation();
    const acceptInFlightRef = useRef(false);

    const previewCode = apiErrorCodeOf(preview.error);
    const acceptCode = apiErrorCodeOf(acceptMutation.error);

    if (!token || acceptCode === DEAD_LINK_CODE) {
        return <InvalidInvitation />;
    }

    // Ahead of the preview: read again, the spent link would answer "invalid".
    if (acceptMutation.isSuccess) {
        if (!signInFailed) {
            return <AuthPending message={copy.accepted.title} />;
        }
        return (
            <AuthCard
                description={copy.accepted.body}
                icon={UserRoundCheckIcon}
                title={copy.accepted.title}
                tone="success"
            >
                <AuthActionLink href={`/${locale}/sign-in`}>
                    {copy.accepted.signIn}
                </AuthActionLink>
            </AuthCard>
        );
    }

    if (acceptCode === EMAIL_IN_USE_CODE) {
        return (
            <AuthCard
                description={copy.emailInUse.body}
                icon={UserRoundXIcon}
                title={copy.emailInUse.title}
                tone="warning"
            >
                <div className="flex flex-col gap-2">
                    <AuthActionLink href={`/${locale}/sign-in`}>
                        {copy.emailInUse.signIn}
                    </AuthActionLink>
                    <AuthActionLink
                        href={`/${locale}/forgot-password`}
                        variant="outline"
                    >
                        {copy.emailInUse.forgotPassword}
                    </AuthActionLink>
                </div>
            </AuthCard>
        );
    }

    if (preview.isLoading) {
        return <AuthPending message={copy.loading} />;
    }

    if (DEAD_PREVIEW_CODES.includes(previewCode ?? "")) {
        return <InvalidInvitation />;
    }

    // Anything else says nothing about the link itself, so it is worth another try.
    if (preview.error || !preview.data) {
        return (
            <AuthCard
                description={
                    previewCode
                        ? handleClientError(
                              new FormattedError(preview.error, locale)
                          )
                        : copy.loadError.body
                }
                icon={CloudOffIcon}
                title={copy.loadError.title}
                tone="warning"
            >
                <Button
                    className="w-full"
                    loading={preview.isFetching}
                    onClick={() => preview.refetch()}
                    type="button"
                    variant="outline"
                >
                    {dictionary.components.button.retry}
                </Button>
            </AuthCard>
        );
    }

    if (signedInEmail) {
        return (
            <AuthCard
                description={copy.signedIn.body.replace(
                    "{email}",
                    signedInEmail
                )}
                icon={UserRoundXIcon}
                title={copy.title}
            >
                <Button
                    className="w-full"
                    loading={signOut.isPending}
                    onClick={() =>
                        signOut.mutate(undefined, {
                            // A full load: signing out navigates to the sign-in page.
                            onSuccess: () =>
                                window.location.assign(
                                    `/${locale}/invite/account?token=${encodeURIComponent(token)}`
                                ),
                        })
                    }
                    size="lg"
                    type="button"
                >
                    {copy.signedIn.signOut}
                </Button>
            </AuthCard>
        );
    }

    // The token is single use, so a double click must not send two requests.
    const accept = (
        password: string,
        onPasswordRefused: (error: unknown) => void
    ) => {
        if (acceptInFlightRef.current) {
            return;
        }
        acceptInFlightRef.current = true;
        acceptMutation.mutate(
            { token, password, locale },
            {
                onSuccess: ({ email }) => signIn.mutate({ email, password }),
                onError: (error) => {
                    acceptInFlightRef.current = false;
                    if (isPasswordCompromised(error)) {
                        onPasswordRefused(error);
                        return;
                    }
                    const code = apiErrorCodeOf(error);
                    // These swap the whole card, so a toast would repeat it.
                    if (code !== EMAIL_IN_USE_CODE && code !== DEAD_LINK_CODE) {
                        errorAlert(
                            handleClientError(new FormattedError(error, locale))
                        );
                    }
                },
            }
        );
    };

    return (
        <PasswordForm
            invitation={preview.data}
            onSubmit={accept}
            submitting={acceptMutation.isPending}
        />
    );
}

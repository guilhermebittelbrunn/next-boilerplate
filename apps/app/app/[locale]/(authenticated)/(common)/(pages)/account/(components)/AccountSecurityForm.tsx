"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAuthActions } from "@repo/auth/provider";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountDTO } from "@repo/sdk/src/types";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "@repo/shared/utils/helpers/passwordRefusal";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { lacksPasswordProvider } from "@/shared/lib/signInMethods";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useAccountMutations } from "../(hooks)/useAccountMutations";
import {
    type AccountPasswordFormValues,
    buildAccountPasswordSchema,
} from "../(validations)/accountFormSchema";
import { AccountActivityPanel } from "./AccountActivityPanel";
import { AccountPasswordSetForm } from "./AccountPasswordSetForm";
import { AccountSecondFactorPanel } from "./AccountSecondFactorPanel";
import { AccountSessionsPanel } from "./AccountSessionsPanel";
import { AccountSignInMethodsPanel } from "./AccountSignInMethodsPanel";

type AccountSecurityFormProps = {
    account: AccountDTO | undefined;
    passwordOnly?: boolean;
};

export function AccountSecurityForm({
    account,
    passwordOnly = false,
}: AccountSecurityFormProps) {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const { signOut } = useAuthActions();
    const accountSecurity = dictionary.apps.app.pages.common.account.security;
    const { changePasswordMutation, revokeSessionsMutation } =
        useAccountMutations();

    const schema = useMemo(
        () => buildAccountPasswordSchema(dictionary),
        [dictionary]
    );

    const form = useForm<AccountPasswordFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            currentPassword: "",
            password: "",
            confirmPassword: "",
        },
    });

    // A password change and "sign out everywhere" revoke every Firebase session of the
    // account, this one included: staying on it would only fail the next request.
    const onSubmit = (values: AccountPasswordFormValues) => {
        changePasswordMutation.mutate(
            {
                currentPassword: values.currentPassword,
                password: values.password,
            },
            {
                onSuccess: () => signOut.mutate(),
                onError: (error) => {
                    if (isPasswordCompromised(error)) {
                        showPasswordCompromised(form, error, locale);
                    }
                },
            }
        );
    };

    return (
        <div className="flex w-full flex-col gap-6">
            {passwordOnly ? null : (
                <AccountSignInMethodsPanel account={account} />
            )}

            {lacksPasswordProvider(account) ? (
                <AccountPasswordSetForm account={account} />
            ) : (
                <SettingsSection
                    description={accountSecurity.description}
                    title={accountSecurity.passwordTitle}
                >
                    <Form {...form}>
                        <form
                            className="flex w-full flex-col"
                            onSubmit={form.handleSubmit(onSubmit)}
                        >
                            <FormContainer>
                                <div className="col-span-1 md:col-span-2">
                                    <HookFormInputPassword
                                        autoComplete="current-password"
                                        label={accountSecurity.currentPassword}
                                        name="currentPassword"
                                    />
                                </div>
                                <div className="col-span-1">
                                    <HookFormInputPassword
                                        autoComplete="new-password"
                                        label={accountSecurity.newPassword}
                                        name="password"
                                    />
                                </div>
                                <div className="col-span-1">
                                    <HookFormInputPassword
                                        autoComplete="new-password"
                                        label={accountSecurity.confirmPassword}
                                        name="confirmPassword"
                                    />
                                </div>
                            </FormContainer>
                            <Footer
                                confirmLabel={accountSecurity.save}
                                disabled={isImpersonating}
                                isLoading={changePasswordMutation.isPending}
                                showBack={false}
                                sticky={false}
                            />
                        </form>
                    </Form>
                </SettingsSection>
            )}

            {passwordOnly ? null : (
                <>
                    <AccountSecondFactorPanel />
                    <AccountSessionsPanel />
                    <SettingsSection
                        description={
                            accountSecurity.signOutEverywhereDescription
                        }
                        title={accountSecurity.signOutEverywhere}
                    >
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    className="self-start"
                                    disabled={isImpersonating}
                                    type="button"
                                    variant="outline"
                                >
                                    {accountSecurity.signOutEverywhere}
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>
                                        {accountSecurity.signOutEverywhere}
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        {
                                            accountSecurity.signOutEverywhereConfirm
                                        }
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>
                                        {accountSecurity.cancel}
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        onClick={() =>
                                            revokeSessionsMutation.mutate(
                                                undefined,
                                                {
                                                    onSuccess: () =>
                                                        signOut.mutate(),
                                                }
                                            )
                                        }
                                        variant="destructive"
                                    >
                                        {
                                            accountSecurity.signOutEverywhereAction
                                        }
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </SettingsSection>
                    <AccountActivityPanel />
                </>
            )}
        </div>
    );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAuthActions } from "@repo/auth/provider";
import { HookFormInputPassword } from "@repo/design-system/components/form/hookform/hookformInputPassword";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountDTO } from "@repo/sdk/src/types";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "@repo/shared/utils/helpers/passwordRefusal";
import { useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import {
    firstLinkedSocialProvider,
    socialProviderLabel,
} from "@/shared/lib/signInMethods";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useSignInMethodMutations } from "../(hooks)/useSignInMethodMutations";
import {
    type AccountPasswordSetFormValues,
    buildAccountPasswordSetSchema,
} from "../(validations)/accountFormSchema";

type AccountPasswordSetFormProps = {
    account: AccountDTO | undefined;
};

export function AccountPasswordSetForm({
    account,
}: AccountPasswordSetFormProps) {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const { signOut } = useAuthActions();
    const accountSecurity = dictionary.apps.app.pages.common.account.security;
    const setPasswordCopy = accountSecurity.setPassword;
    const providerId = firstLinkedSocialProvider(account);
    const providerLabel = socialProviderLabel(
        providerId,
        accountSecurity.signInMethods.methods
    );
    const { setPasswordMutation } = useSignInMethodMutations();

    const schema = useMemo(
        () => buildAccountPasswordSetSchema(dictionary),
        [dictionary]
    );

    const form = useForm<AccountPasswordSetFormValues>({
        resolver: zodResolver(schema),
        defaultValues: { password: "", confirmPassword: "" },
    });

    // A second submit before the re-render that disables the button would open a second
    // provider popup, so the in-flight state is tracked outside React's render cycle.
    const inFlightRef = useRef(false);

    // The form is validated before the provider popup opens, so a typo never costs a
    // re-authentication. Every session ends once the password is set.
    const onSubmit = (values: AccountPasswordSetFormValues) => {
        if (inFlightRef.current) {
            return;
        }
        inFlightRef.current = true;
        setPasswordMutation.mutate(
            { password: values.password, providerId },
            {
                onSuccess: () => signOut.mutate(),
                onError: (error) => {
                    if (isPasswordCompromised(error)) {
                        showPasswordCompromised(form, error, locale);
                    }
                },
                onSettled: () => {
                    inFlightRef.current = false;
                },
            }
        );
    };

    return (
        <SettingsSection
            description={setPasswordCopy.description.replaceAll(
                "{provider}",
                providerLabel
            )}
            title={setPasswordCopy.title}
        >
            <Form {...form}>
                <form
                    className="flex w-full flex-col"
                    onSubmit={form.handleSubmit(onSubmit)}
                >
                    <FormContainer>
                        <div className="col-span-1">
                            <HookFormInputPassword
                                autoComplete="new-password"
                                label={setPasswordCopy.newPassword}
                                name="password"
                            />
                        </div>
                        <div className="col-span-1">
                            <HookFormInputPassword
                                autoComplete="new-password"
                                label={setPasswordCopy.confirmPassword}
                                name="confirmPassword"
                            />
                        </div>
                    </FormContainer>
                    <Footer
                        confirmLabel={setPasswordCopy.save.replace(
                            "{provider}",
                            providerLabel
                        )}
                        disabled={isImpersonating}
                        isLoading={setPasswordMutation.isPending}
                        showBack={false}
                        sticky={false}
                    />
                </form>
            </Form>
        </SettingsSection>
    );
}

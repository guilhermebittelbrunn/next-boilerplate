"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormRadioGroup } from "@repo/design-system/components/form/hookform/hookformRadioGroup";
import { HookFormSelect } from "@repo/design-system/components/form/hookform/hookformSelect";
import { HookFormSwitch } from "@repo/design-system/components/form/hookform/hookformSwitch";
import { Form } from "@repo/design-system/components/ui/form";
import type { RadioOption } from "@repo/design-system/components/ui/radio-group-input";
import { getDictionary } from "@repo/internationalization/client";
import {
    hasLanguageChoice,
    isPublishedLocale,
    resolveLocale,
} from "@repo/internationalization/utils";
import type { AccountDTO } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { navigateInLocale } from "@/shared/lib/localeNavigation";
import { withLocalePath } from "@/shared/lib/localePath";
import {
    PREFERENCE_COOKIE_TTL_SECONDS,
    storeActiveTheme,
} from "@/shared/lib/themePreference";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useAccountMutations } from "../(hooks)/useAccountMutations";
import {
    type AccountPreferencesFormValues,
    accountThemeValues,
    buildAccountPreferencesSchema,
} from "../(validations)/accountFormSchema";

/** Endonyms: a language is always offered in its own language, never translated. */
const languageOptions = [
    { value: "pt-br", label: "Português" },
    { value: "en", label: "English" },
    { value: "es", label: "Español" },
];

type AccountPreferencesFormProps = {
    account: AccountDTO | undefined;
    accountPath?: string;
};

export function AccountPreferencesForm({
    account,
    accountPath = "/account",
}: AccountPreferencesFormProps) {
    const { dictionary } = getDictionary();
    const router = useRouter();
    const { setTheme } = useTheme();
    const { isImpersonating } = useAuthRequestPanel();
    const accountPreferences =
        dictionary.apps.app.pages.common.account.preferences;
    const { updatePreferencesMutation } = useAccountMutations();

    const canChooseLanguage = hasLanguageChoice();

    const schema = useMemo(() => buildAccountPreferencesSchema(), []);

    const form = useForm<AccountPreferencesFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            theme: "system",
            locale: resolveLocale(null),
            reengagementEmails: true,
        },
    });
    useUnsavedChangesGuard(form.formState.isDirty);

    useEffect(() => {
        if (account) {
            form.reset({
                theme: account.preferences.theme,
                locale: resolveLocale(account.preferences.locale),
                reengagementEmails:
                    account.preferences.reengagementEmails !== false,
            });
        }
    }, [account, form]);

    const themeOptions = useMemo<RadioOption[]>(
        () =>
            accountThemeValues.map((value) => ({
                value,
                label: accountPreferences.themeOptions[value],
            })),
        [accountPreferences.themeOptions]
    );

    const onSubmit = (values: AccountPreferencesFormValues) => {
        // Without a language field, the stored choice is left as it is.
        const { theme, reengagementEmails } = values;
        updatePreferencesMutation.mutate(
            {
                preferences: canChooseLanguage
                    ? values
                    : { theme, reengagementEmails },
            },
            {
                onSuccess: () => {
                    // Both cookies are read on the server for the first paint, so they
                    // are written before navigating, not after.
                    setTheme(values.theme);
                    storeActiveTheme(values.theme);
                    setCookie(
                        "x-locale",
                        values.locale,
                        PREFERENCE_COOKIE_TTL_SECONDS
                    );
                    const preferencesPath = withLocalePath(
                        values.locale,
                        `${accountPath}?tab=preferences`
                    );
                    navigateInLocale(values.locale, preferencesPath, () => {
                        router.push(preferencesPath);
                        router.refresh();
                    });
                },
            }
        );
    };

    return (
        <SettingsSection
            description={accountPreferences.description}
            title={accountPreferences.title}
        >
            <Form {...form}>
                <form
                    className="flex w-full flex-col"
                    onSubmit={form.handleSubmit(onSubmit)}
                >
                    <FormContainer>
                        <div className="col-span-1 md:col-span-2">
                            <HookFormRadioGroup
                                label={accountPreferences.theme}
                                name="theme"
                                options={themeOptions}
                            />
                        </div>
                        {canChooseLanguage ? (
                            <div className="col-span-1 md:col-span-2">
                                <HookFormSelect
                                    label={accountPreferences.language}
                                    name="locale"
                                    options={languageOptions.filter(
                                        ({ value }) => isPublishedLocale(value)
                                    )}
                                    placeholder={accountPreferences.language}
                                    searchable={false}
                                />
                            </div>
                        ) : null}
                        {account?.reengagementEmailsAvailable ? (
                            <div className="col-span-1 flex flex-col gap-1 md:col-span-2">
                                <HookFormSwitch
                                    description={
                                        accountPreferences.reengagementEmailsHint
                                    }
                                    label={
                                        accountPreferences.reengagementEmails
                                    }
                                    name="reengagementEmails"
                                />
                                <p
                                    aria-hidden="true"
                                    className="text-muted-foreground text-sm"
                                >
                                    {accountPreferences.reengagementEmailsHint}
                                </p>
                            </div>
                        ) : null}
                    </FormContainer>
                    <Footer
                        confirmLabel={accountPreferences.save}
                        disabled={isImpersonating}
                        isLoading={updatePreferencesMutation.isPending}
                        showBack={false}
                        sticky={false}
                    />
                </form>
            </Form>
        </SettingsSection>
    );
}

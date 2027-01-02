"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormRadioGroup } from "@repo/design-system/components/form/hookform/hookformRadioGroup";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Form } from "@repo/design-system/components/ui/form";
import { useAlert } from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import { FEATURE_FLAG_MODES, type FeatureFlagDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { useUpdateFeatureFlag } from "../(hooks)/useUpdateFeatureFlag";
import {
    buildFeatureFlagFormSchema,
    type FeatureFlagFormValues,
    toFeatureFlagFormValues,
    toFeatureFlagRequest,
} from "../(validations)/featureFlagFormSchema";
import {
    FeatureFlagAccountsField,
    type PickedAccount,
} from "./FeatureFlagAccountsField";

const ISO_DATE_LENGTH = "YYYY-MM-DD".length;

const formatReviewDate = (date: string, locale: string): string =>
    new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));

export function FeatureFlagForm({ flag }: { flag: FeatureFlagDTO }) {
    const { dictionary, locale } = getDictionary();
    const featureFlagsCopy = dictionary.apps.app.pages.admin.featureFlags;
    const { successAlert, errorAlert } = useAlert();
    const { mutate, isPending } = useUpdateFeatureFlag(flag.key);
    const archivedLabel = featureFlagsCopy.accounts.archived;

    const schema = useMemo(
        () => buildFeatureFlagFormSchema(dictionary),
        [dictionary]
    );
    const form = useForm<FeatureFlagFormValues>({
        resolver: zodResolver(schema),
        defaultValues: toFeatureFlagFormValues(flag, archivedLabel),
    });
    const { isDirty } = form.formState;
    const mode = useWatch({ control: form.control, name: "mode" });
    useUnsavedChangesGuard(isDirty);
    // Outside the accounts field, which unmounts while another mode is looked at.
    const [pickedAccount, setPickedAccount] = useState<PickedAccount>(null);

    // A refetch must not wipe what the admin is in the middle of editing.
    useEffect(() => {
        if (!form.formState.isDirty) {
            form.reset(toFeatureFlagFormValues(flag, archivedLabel));
        }
    }, [flag, archivedLabel, form]);

    const modeOptions = FEATURE_FLAG_MODES.map((value) => ({
        value,
        label: featureFlagsCopy.mode[value],
    }));
    const isReviewOverdue =
        flag.reviewBy < new Date().toISOString().slice(0, ISO_DATE_LENGTH);

    const submit = form.handleSubmit((values) => {
        mutate(toFeatureFlagRequest(values), {
            onSuccess: (saved) => {
                form.reset(toFeatureFlagFormValues(saved, archivedLabel));
                successAlert(featureFlagsCopy.success);
            },
            onError: (error) => {
                errorAlert(
                    handleClientError(new FormattedError(error, locale))
                );
            },
        });
    });

    return (
        <Form {...form}>
            <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
                <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
                    <span>
                        {featureFlagsCopy.reviewBy.replace(
                            "{date}",
                            formatReviewDate(flag.reviewBy, locale)
                        )}
                    </span>
                    {flag.updatedAt === null ? (
                        <Badge variant="secondary">
                            {featureFlagsCopy.badges.codeDefault}
                        </Badge>
                    ) : null}
                    {isReviewOverdue ? (
                        <Badge variant="warning">
                            {featureFlagsCopy.badges.reviewOverdue}
                        </Badge>
                    ) : null}
                </div>
                <fieldset className="contents" disabled={isPending}>
                    <HookFormRadioGroup
                        label={featureFlagsCopy.mode.label}
                        name="mode"
                        options={modeOptions}
                    />
                    {mode === "selected" ? (
                        <FeatureFlagAccountsField
                            chosen={pickedAccount}
                            onChoose={setPickedAccount}
                        />
                    ) : null}
                    <Footer
                        className="mt-0"
                        confirmLabel={featureFlagsCopy.actions.save}
                        isLoading={isPending}
                        showBack={false}
                        sticky={false}
                    />
                </fieldset>
            </form>
        </Form>
    );
}

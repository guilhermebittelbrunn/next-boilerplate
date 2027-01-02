"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormDateInput } from "@repo/design-system/components/form/hookform/hookformDateInput";
import { HookFormSelect } from "@repo/design-system/components/form/hookform/hookformSelect";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import type { SelectOption } from "@repo/design-system/components/ui/select";
import { getDictionary } from "@repo/internationalization/client";
import { AuditLevel, UserType } from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { useListUsers } from "@/shared/hooks/useListUsers";
import type { AuditEventFilters } from "../(hooks)/useListAuditEvents";
import {
    type AuditFiltersFormValues,
    auditFiltersDefaults,
    auditLevelAll,
    auditUserAll,
    buildAuditFiltersSchema,
} from "../(validations)/auditFiltersSchema";

type AuditFiltersProps = {
    onApply: (filters: AuditEventFilters) => void;
    initialUserId?: string;
};

function toQueryFilters(values: AuditFiltersFormValues): AuditEventFilters {
    return {
        ...(values.userId === auditUserAll ? {} : { userId: values.userId }),
        ...(values.from ? { from: values.from } : {}),
        ...(values.to ? { to: values.to } : {}),
        ...(values.level === auditLevelAll
            ? {}
            : { level: values.level as AuditLevel }),
    };
}

export function AuditFilters({ onApply, initialUserId }: AuditFiltersProps) {
    const { dictionary } = getDictionary();
    const auditTrail = dictionary.apps.app.pages.admin.auditTrail;
    const auditFilters = auditTrail.filters;
    const { data: users } = useListUsers();

    const schema = useMemo(
        () => buildAuditFiltersSchema(dictionary),
        [dictionary]
    );

    const form = useForm<AuditFiltersFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            ...auditFiltersDefaults,
            userId: initialUserId ?? auditUserAll,
        },
    });

    const userOptions = useMemo<SelectOption[]>(() => {
        const options = [
            { value: auditUserAll, label: auditFilters.userAll },
            ...(users ?? []).map((user) => ({
                value: user.id,
                label:
                    user.email ??
                    user.displayName ??
                    (user.type === UserType.ADMIN ? user.uid : user.id),
            })),
        ];
        // A value with no option shows the placeholder, which reads "all users": the list
        // still loading, or an archived person, must not look unfiltered.
        if (
            initialUserId &&
            !options.some((option) => option.value === initialUserId)
        ) {
            options.push({ value: initialUserId, label: initialUserId });
        }
        return options;
    }, [users, auditFilters.userAll, initialUserId]);

    const levelOptions = useMemo<SelectOption[]>(
        () => [
            { value: auditLevelAll, label: auditFilters.levelAll },
            {
                value: AuditLevel.SENSITIVE,
                label: auditTrail.list.levelLabels.sensitive,
            },
            {
                value: AuditLevel.INFO,
                label: auditTrail.list.levelLabels.info,
            },
        ],
        [auditFilters.levelAll, auditTrail.list.levelLabels]
    );

    return (
        <Form {...form}>
            <form
                className="flex w-full flex-col gap-4 rounded-xl bg-card p-4 text-card-foreground shadow-card sm:p-5"
                onSubmit={form.handleSubmit((values) =>
                    onApply(toQueryFilters(values))
                )}
            >
                <FormContainer className="md:grid-cols-2 lg:grid-cols-4">
                    <HookFormSelect
                        label={auditFilters.userLabel}
                        name="userId"
                        options={userOptions}
                        placeholder={auditFilters.userPlaceholder}
                        searchable
                    />
                    <HookFormSelect
                        label={auditFilters.levelLabel}
                        name="level"
                        options={levelOptions}
                    />
                    <HookFormDateInput
                        label={auditFilters.fromLabel}
                        name="from"
                        placeholder={auditFilters.datePlaceholder}
                    />
                    <HookFormDateInput
                        label={auditFilters.toLabel}
                        name="to"
                        placeholder={auditFilters.datePlaceholder}
                    />
                </FormContainer>
                <div className="flex flex-wrap justify-end gap-2">
                    <Button
                        onClick={() => {
                            form.reset(auditFiltersDefaults);
                            onApply({});
                        }}
                        type="button"
                        variant="ghost"
                    >
                        {auditFilters.clear}
                    </Button>
                    <Button type="submit">{auditFilters.apply}</Button>
                </div>
            </form>
        </Form>
    );
}

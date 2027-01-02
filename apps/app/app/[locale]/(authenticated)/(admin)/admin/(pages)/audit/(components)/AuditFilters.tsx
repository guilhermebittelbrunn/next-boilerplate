"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormDateInput } from "@repo/design-system/components/form/hookform/hookformDateInput";
import { HookFormSelect } from "@repo/design-system/components/form/hookform/hookformSelect";
import { Button } from "@repo/design-system/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@repo/design-system/components/ui/form";
import type { SelectOption } from "@repo/design-system/components/ui/select";
import { getDictionary } from "@repo/internationalization/client";
import { AuditLevel, type UserWithAuthDTO } from "@repo/sdk/src/types";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { UserPicker } from "@/shared/components/ui/UserPicker";
import { useFindUserById } from "../../users/(hooks)/useFindUserById";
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

const personLabel = (user: UserWithAuthDTO) =>
    user.email ?? user.displayName ?? user.id;

export function AuditFilters({ onApply, initialUserId }: AuditFiltersProps) {
    const { dictionary } = getDictionary();
    const auditTrail = dictionary.apps.app.pages.admin.auditTrail;
    const auditFilters = auditTrail.filters;
    const [chosen, setChosen] = useState<{ id: string; label: string } | null>(
        null
    );
    const { data: userFromUrl } = useFindUserById(
        initialUserId === auditUserAll ? undefined : initialUserId
    );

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

    const userId = useWatch({ control: form.control, name: "userId" });

    // Never the "all users" text while a person is applied, even if they cannot be read.
    const selectedUserLabel = () => {
        if (userId === auditUserAll) {
            return auditFilters.userAll;
        }
        if (chosen?.id === userId) {
            return chosen.label;
        }
        return userFromUrl?.id === userId ? personLabel(userFromUrl) : userId;
    };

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
                    <FormField
                        control={form.control}
                        name="userId"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{auditFilters.userLabel}</FormLabel>
                                <FormControl>
                                    <UserPicker
                                        clearOption={{
                                            label: auditFilters.userAll,
                                            onSelect: () =>
                                                field.onChange(auditUserAll),
                                        }}
                                        isSelected={(user) =>
                                            user.id === field.value
                                        }
                                        label={auditFilters.userLabel}
                                        onSelect={(user) => {
                                            setChosen({
                                                id: user.id,
                                                label: personLabel(user),
                                            });
                                            field.onChange(user.id);
                                        }}
                                        placeholder={
                                            auditFilters.userPlaceholder
                                        }
                                        selectedLabel={selectedUserLabel()}
                                        triggerClassName="w-full"
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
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

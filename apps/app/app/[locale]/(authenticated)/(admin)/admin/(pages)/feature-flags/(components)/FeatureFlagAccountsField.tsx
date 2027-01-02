"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { FEATURE_FLAG_ACCOUNTS_MAX, UserType } from "@repo/sdk/src/types";
import { useEffect, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { UserPicker } from "@/shared/components/ui/UserPicker";
import { isOrganizationMembersEnabled } from "@/shared/lib/organizationMembersEnabled";
import type { FeatureFlagFormValues } from "../(validations)/featureFlagFormSchema";

/** Where focus goes once the list has re-rendered: a row's remove button or the picker. */
type FocusTarget = number | "picker" | null;

export type PickedAccount = { id: string; label: string } | null;

type FeatureFlagAccountsFieldProps = {
    chosen: PickedAccount;
    onChoose: (account: PickedAccount) => void;
};

export function FeatureFlagAccountsField({
    chosen,
    onChoose,
}: FeatureFlagAccountsFieldProps) {
    const { dictionary } = getDictionary();
    const accountsCopy = dictionary.apps.app.pages.admin.featureFlags.accounts;
    const { clearErrors, control, setValue } =
        useFormContext<FeatureFlagFormValues>();
    const organizations = useWatch({ control, name: "organizations" });
    const addedUsers = useWatch({ control, name: "addedUsers" });
    const pickedUserId = useWatch({ control, name: "pickedUserId" });
    const pickerRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const focusTarget = useRef<FocusTarget>(null);

    const rows = [
        ...organizations.map((account) => ({
            ...account,
            field: "organizations" as const,
        })),
        ...addedUsers.map((account) => ({
            ...account,
            field: "addedUsers" as const,
        })),
    ];

    useEffect(() => {
        const target = focusTarget.current;
        if (target === null) {
            return;
        }
        focusTarget.current = null;
        const element =
            target === "picker"
                ? pickerRef.current?.querySelector("button")
                : listRef.current?.querySelectorAll("button")[target];
        element?.focus();
    });

    const picked = chosen?.id === pickedUserId ? chosen : undefined;

    const clearPick = () => {
        focusTarget.current = "picker";
        setValue("pickedUserId", "", { shouldDirty: true });
        clearErrors("organizations");
    };

    const add = () => {
        if (!picked) {
            return;
        }
        setValue("addedUsers", [...addedUsers, picked], { shouldDirty: true });
        clearPick();
    };

    const remove = (index: number) => {
        const { field, id } = rows[index];
        const remaining = rows.length - 1;
        focusTarget.current =
            remaining === 0 ? "picker" : Math.min(index, remaining - 1);
        const source = field === "organizations" ? organizations : addedUsers;
        setValue(
            field,
            source.filter((account) => account.id !== id),
            { shouldDirty: true }
        );
    };

    return (
        <div className="flex min-w-0 flex-col gap-3">
            <FormField
                control={control}
                name="organizations"
                render={({ field }) => (
                    <FormItem>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                            <div
                                className="flex min-w-0 flex-1 flex-col gap-2"
                                ref={(element) => {
                                    pickerRef.current = element;
                                    // Lets a refused submit move focus here.
                                    field.ref(element?.querySelector("button"));
                                }}
                            >
                                <FormLabel>{accountsCopy.label}</FormLabel>
                                <FormControl>
                                    <UserPicker
                                        excludedIds={addedUsers.map(
                                            ({ id }) => id
                                        )}
                                        label={accountsCopy.label}
                                        onSelect={(user) => {
                                            onChoose({
                                                id: user.id,
                                                label:
                                                    user.email ??
                                                    user.displayName ??
                                                    user.id,
                                            });
                                            setValue("pickedUserId", user.id, {
                                                shouldDirty: true,
                                            });
                                        }}
                                        placeholder={accountsCopy.placeholder}
                                        selectedLabel={picked?.label ?? null}
                                        triggerClassName="w-full"
                                        type={UserType.COMMON}
                                    />
                                </FormControl>
                            </div>
                            <Button
                                disabled={
                                    !picked ||
                                    rows.length >= FEATURE_FLAG_ACCOUNTS_MAX
                                }
                                onClick={add}
                                type="button"
                                variant="outline"
                            >
                                {accountsCopy.add}
                            </Button>
                            {pickedUserId ? (
                                <Button
                                    onClick={clearPick}
                                    type="button"
                                    variant="ghost"
                                >
                                    {accountsCopy.clear}
                                </Button>
                            ) : null}
                        </div>
                        <FormMessage />
                    </FormItem>
                )}
            />
            {isOrganizationMembersEnabled() ? (
                <p className="text-muted-foreground text-sm">
                    {accountsCopy.teamHint}
                </p>
            ) : null}
            {rows.length > 0 ? (
                <ul
                    aria-label={accountsCopy.listLabel}
                    className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-md border"
                    ref={listRef}
                >
                    {rows.map((row, index) => (
                        <li
                            className="flex items-center justify-between gap-3 py-1.5 pr-1.5 pl-3"
                            key={`${row.field}-${row.id}`}
                        >
                            <span className="min-w-0 text-sm [overflow-wrap:anywhere]">
                                {row.label}
                            </span>
                            <Button
                                aria-label={accountsCopy.removeLabel.replace(
                                    "{account}",
                                    row.label
                                )}
                                className="hit-area shrink-0"
                                onClick={() => remove(index)}
                                size="sm"
                                type="button"
                                variant="ghost"
                            >
                                {accountsCopy.remove}
                            </Button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

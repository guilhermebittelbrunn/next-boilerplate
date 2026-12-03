"use client";

import { Label } from "@repo/design-system/components/ui/label";
import {
    NativeSelect,
    NativeSelectOption,
} from "@repo/design-system/components/ui/native-select";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountDTO } from "@repo/sdk/src/types";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useId } from "react";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { useUnsavedChangesContext } from "@/shared/providers/UnsavedChangesProvider";
import { AccountBillingPanel } from "./AccountBillingPanel";
import { AccountPreferencesForm } from "./AccountPreferencesForm";
import { AccountPrivacyPanel } from "./AccountPrivacyPanel";
import { AccountProfileForm } from "./AccountProfileForm";
import { AccountSecurityForm } from "./AccountSecurityForm";
import {
    type AccountTabValue,
    accountTabHref,
    accountTabValues,
    adminAccountTabValues,
    resolveAccountTab,
} from "./accountTabRouting";

type AccountTabsProps = {
    account: AccountDTO | undefined;
    area?: "common" | "admin";
};

function AccountSectionHeading({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <div className="flex flex-col gap-1">
            <h2 className="text-balance font-semibold text-lg tracking-tight">
                {title}
            </h2>
            <p className="max-w-prose text-pretty text-muted-foreground text-sm">
                {description}
            </p>
        </div>
    );
}

export function AccountTabs({ account, area = "common" }: AccountTabsProps) {
    const { dictionary } = getDictionary();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const sectionSelectId = useId();
    const unsavedChanges = useUnsavedChangesContext();
    const accountCopy = dictionary.apps.app.pages.common.account;
    const isAdminArea = area === "admin";
    const tabValues = isAdminArea ? adminAccountTabValues : accountTabValues;
    const sectionDescriptions = isAdminArea
        ? {
              ...accountCopy.sections,
              ...dictionary.apps.app.pages.admin.account.sections,
          }
        : accountCopy.sections;

    const requestedTab = searchParams.get("tab");
    const activeTab = resolveAccountTab(requestedTab, tabValues);

    // Next keeps useSearchParams in sync with the History API, so the section follows
    // the URL without a router navigation re-rendering the page on the server.
    const selectTab = (value: string) => {
        const href = accountTabHref(
            pathname,
            searchParams,
            resolveAccountTab(value, tabValues)
        );
        // Switching sections unmounts the open form, so a dirty one goes through the
        // same confirmation as leaving the page.
        if (unsavedChanges?.isBlocking) {
            unsavedChanges.requestNavigation(href);
            return;
        }
        window.history.replaceState(null, "", href);
    };

    useEffect(() => {
        if (requestedTab !== activeTab) {
            window.history.replaceState(
                null,
                "",
                accountTabHref(pathname, searchParams, activeTab)
            );
        }
    }, [requestedTab, activeTab, pathname, searchParams]);

    const sectionContent: Record<AccountTabValue, ReactNode> = {
        profile: (
            <AccountProfileForm
                account={account}
                allowEmailChange={!isAdminArea}
            />
        ),
        security: (
            <AccountSecurityForm account={account} passwordOnly={isAdminArea} />
        ),
        preferences: (
            <AccountPreferencesForm
                account={account}
                accountPath={isAdminArea ? "/admin/account" : "/account"}
            />
        ),
        billing: <AccountBillingPanel account={account} />,
        privacy: <AccountPrivacyPanel account={account} />,
    };

    return (
        <Tabs
            className="flex-col gap-6 lg:flex-row lg:items-start lg:gap-10"
            onValueChange={selectTab}
            orientation="vertical"
            value={activeTab}
        >
            <div className="lg:hidden">
                <Label className="sr-only" htmlFor={sectionSelectId}>
                    {accountCopy.sectionNav.label}
                </Label>
                <NativeSelect
                    className="min-w-56"
                    id={sectionSelectId}
                    onChange={(event) => selectTab(event.target.value)}
                    value={activeTab}
                >
                    {tabValues.map((value) => (
                        <NativeSelectOption key={value} value={value}>
                            {accountCopy.tabs[value]}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
            </div>

            <TabsList
                aria-label={accountCopy.sectionNav.label}
                className="hidden w-48 shrink-0 items-stretch gap-0.5 p-0 lg:flex"
                variant="line"
            >
                {tabValues.map((value) => (
                    <TabsTrigger
                        className="h-auto min-h-9 justify-start whitespace-normal px-3 py-2 text-left font-normal text-muted-foreground after:hidden hover:bg-accent/60 hover:text-foreground data-[state=active]:font-medium data-[state=active]:text-foreground group-data-[variant=line]/tabs-list:data-[state=active]:bg-accent dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-accent"
                        key={value}
                        value={value}
                    >
                        {accountCopy.tabs[value]}
                    </TabsTrigger>
                ))}
            </TabsList>

            <div className="flex min-w-0 flex-1 flex-col gap-6">
                <ImpersonationReadOnlyNotice />
                {tabValues.map((value) => (
                    <TabsContent
                        className="flex flex-col gap-6"
                        key={value}
                        value={value}
                    >
                        <AccountSectionHeading
                            description={sectionDescriptions[value]}
                            title={accountCopy.tabs[value]}
                        />
                        {sectionContent[value]}
                    </TabsContent>
                ))}
            </div>
        </Tabs>
    );
}

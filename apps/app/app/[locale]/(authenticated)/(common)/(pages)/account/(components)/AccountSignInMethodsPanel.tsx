"use client";

import { useAuthActions } from "@repo/auth/provider";
import { GOOGLE_PROVIDER_ID, isSocialProviderId } from "@repo/auth/providers";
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
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountDTO } from "@repo/sdk/src/types";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useEnabledSocialProviders } from "@/shared/hooks/useSignInProviders";
import {
    PASSWORD_PROVIDER_ID,
    socialProviderLabel,
} from "@/shared/lib/signInMethods";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useSignInMethodMutations } from "../(hooks)/useSignInMethodMutations";

type AccountSignInMethodsPanelProps = {
    account: AccountDTO | undefined;
};

type SignInMethodRow = {
    providerId: string;
    label: string;
    linked: boolean;
    email: string | null;
};

export function AccountSignInMethodsPanel({
    account,
}: AccountSignInMethodsPanelProps) {
    const { dictionary } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const { signOut } = useAuthActions();
    const { linkProviderMutation, unlinkMutation } = useSignInMethodMutations();
    const enabledSocialProviders = useEnabledSocialProviders();
    const methodsCopy =
        dictionary.apps.app.pages.common.account.security.signInMethods;

    const providers = account?.providerData ?? [];
    const linkedCount = providers.length;
    const isMutating =
        linkProviderMutation.isPending || unlinkMutation.isPending;
    const knownProviderIds: string[] = [
        PASSWORD_PROVIDER_ID,
        ...enabledSocialProviders,
    ];
    const actionsDisabled = isImpersonating || isMutating;

    const labelOf = (providerId: string) => {
        if (providerId === PASSWORD_PROVIDER_ID) {
            return methodsCopy.methods.password;
        }
        if (isSocialProviderId(providerId)) {
            return socialProviderLabel(providerId, methodsCopy.methods);
        }
        return providerId;
    };

    const warningOf = (providerId: string) => {
        if (providerId === PASSWORD_PROVIDER_ID) {
            return methodsCopy.unlinkDialog.passwordWarning;
        }
        if (providerId === GOOGLE_PROVIDER_ID) {
            return methodsCopy.unlinkDialog.googleWarning;
        }
        return methodsCopy.unlinkDialog.otherWarning;
    };

    const unlink = (providerId: string) =>
        unlinkMutation.mutate(providerId, {
            onSuccess: () => {
                if (providerId === PASSWORD_PROVIDER_ID) {
                    signOut.mutate();
                }
            },
        });

    const rows: SignInMethodRow[] = account?.providerData
        ? [
              ...knownProviderIds,
              ...providers
                  .map((provider) => provider.providerId)
                  .filter((id) => !knownProviderIds.includes(id)),
          ].map((providerId) => {
              const provider = providers.find(
                  (candidate) => candidate.providerId === providerId
              );
              return {
                  providerId,
                  label: labelOf(providerId),
                  linked: Boolean(provider),
                  email:
                      providerId === PASSWORD_PROVIDER_ID
                          ? null
                          : (provider?.email ?? null),
              };
          })
        : [];

    return (
        <SettingsSection
            description={methodsCopy.description}
            title={methodsCopy.title}
        >
            <ul className="flex flex-col divide-y divide-border">
                {rows.map((row) => {
                    const isLastMethod = row.linked && linkedCount <= 1;
                    const unlinkLabel = methodsCopy.unlinkAriaLabel.replace(
                        "{method}",
                        row.label
                    );
                    const linkableProviderId =
                        !row.linked && isSocialProviderId(row.providerId)
                            ? row.providerId
                            : null;
                    return (
                        <li
                            className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                            key={row.providerId}
                        >
                            <SignInMethodSummary
                                isLastMethod={isLastMethod}
                                lastMethodHint={methodsCopy.lastMethodHint}
                                linkedLabel={methodsCopy.linked}
                                notLinkedLabel={methodsCopy.notLinked}
                                row={row}
                            />
                            {row.linked ? (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            aria-label={unlinkLabel}
                                            className="self-start sm:self-center"
                                            disabled={
                                                actionsDisabled || isLastMethod
                                            }
                                            loading={
                                                unlinkMutation.isPending &&
                                                unlinkMutation.variables ===
                                                    row.providerId
                                            }
                                            size="sm"
                                            type="button"
                                            variant="outline"
                                        >
                                            {methodsCopy.unlink}
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>
                                                {methodsCopy.unlinkDialog.title.replace(
                                                    "{method}",
                                                    row.label
                                                )}
                                            </AlertDialogTitle>
                                            <AlertDialogDescription>
                                                {warningOf(row.providerId)}
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>
                                                {
                                                    methodsCopy.unlinkDialog
                                                        .cancel
                                                }
                                            </AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={() =>
                                                    unlink(row.providerId)
                                                }
                                                variant="destructive"
                                            >
                                                {
                                                    methodsCopy.unlinkDialog
                                                        .confirm
                                                }
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            ) : null}
                            {linkableProviderId ? (
                                <LinkProviderButton
                                    disabled={actionsDisabled}
                                    label={methodsCopy.linkProvider.replace(
                                        "{provider}",
                                        row.label
                                    )}
                                    loading={
                                        linkProviderMutation.isPending &&
                                        linkProviderMutation.variables ===
                                            linkableProviderId
                                    }
                                    onLink={() =>
                                        linkProviderMutation.mutate(
                                            linkableProviderId
                                        )
                                    }
                                />
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        </SettingsSection>
    );
}

type LinkProviderButtonProps = {
    disabled: boolean;
    label: string;
    loading: boolean;
    onLink: () => void;
};

function LinkProviderButton({
    disabled,
    label,
    loading,
    onLink,
}: LinkProviderButtonProps) {
    return (
        <Button
            className="self-start sm:self-center"
            disabled={disabled}
            loading={loading}
            onClick={onLink}
            size="sm"
            type="button"
            variant="outline"
        >
            {label}
        </Button>
    );
}

type SignInMethodSummaryProps = {
    row: SignInMethodRow;
    isLastMethod: boolean;
    linkedLabel: string;
    notLinkedLabel: string;
    lastMethodHint: string;
};

function SignInMethodSummary({
    row,
    isLastMethod,
    linkedLabel,
    notLinkedLabel,
    lastMethodHint,
}: SignInMethodSummaryProps) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 font-medium text-sm">
                {row.label}
                {row.linked ? (
                    <Badge variant="success">{linkedLabel}</Badge>
                ) : (
                    <span className="font-normal text-muted-foreground text-xs">
                        {notLinkedLabel}
                    </span>
                )}
            </span>
            {row.email ? (
                <span className="break-all text-muted-foreground text-xs">
                    {row.email}
                </span>
            ) : null}
            {isLastMethod ? (
                <span className="text-muted-foreground text-xs">
                    {lastMethodHint}
                </span>
            ) : null}
        </div>
    );
}

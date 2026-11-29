"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useState } from "react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useAccountSecondFactorMutations } from "../(hooks)/useAccountSecondFactorMutations";
import { useFindAccountSecondFactor } from "../(hooks)/useFindAccountSecondFactor";
import { AccountRecoveryCodes } from "./AccountRecoveryCodes";
import { AccountSecondFactorCodeDialog } from "./AccountSecondFactorCodeDialog";
import { AccountSecondFactorSetupDialog } from "./AccountSecondFactorSetupDialog";

/** At or below this many unused recovery codes the panel warns before they run out. */
const RECOVERY_CODES_LOW = 2;

type OpenDialog = "setup" | "disable" | "regenerate" | null;

/**
 * Renders nothing while the API has no second factor key: the security tab stays exactly
 * as it is without the feature.
 */
export function AccountSecondFactorPanel() {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const formatDateTime = useFormatDisplayDateTime();
    const secondFactorCopy =
        dictionary.apps.app.pages.common.account.security.secondFactor;
    const {
        data: status,
        isLoading,
        isFetching,
        error,
        refetch,
    } = useFindAccountSecondFactor();
    const { disableMutation, regenerateMutation } =
        useAccountSecondFactorMutations();
    const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
    const [regeneratedCodes, setRegeneratedCodes] = useState<string[] | null>(
        null
    );

    if (status && !status.available) {
        return null;
    }

    const closeDialog = () => {
        setOpenDialog(null);
        setRegeneratedCodes(null);
    };

    const body = () => {
        if (error) {
            return (
                <LoadErrorState
                    message={handleClientError(
                        new FormattedError(error, locale)
                    )}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            );
        }
        if (isLoading || !status) {
            return <Skeleton className="h-10 w-48 rounded-md" />;
        }
        if (!status.enabled) {
            return (
                <Button
                    className="self-start"
                    disabled={isImpersonating}
                    onClick={() => setOpenDialog("setup")}
                    type="button"
                >
                    {secondFactorCopy.enable}
                </Button>
            );
        }
        const lowOnCodes = status.recoveryCodesRemaining <= RECOVERY_CODES_LOW;
        return (
            <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5 text-sm">
                    {status.enabledAt ? (
                        <span>
                            {secondFactorCopy.enabledAt.replace(
                                "{date}",
                                formatDateTime(status.enabledAt)
                            )}
                        </span>
                    ) : null}
                    <span className="text-muted-foreground">
                        {secondFactorCopy.recoveryRemaining.replace(
                            "{count}",
                            String(status.recoveryCodesRemaining)
                        )}
                    </span>
                    {lowOnCodes ? (
                        <p className="max-w-prose text-pretty text-destructive">
                            {secondFactorCopy.recoveryLow}
                        </p>
                    ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        disabled={isImpersonating}
                        onClick={() => setOpenDialog("regenerate")}
                        type="button"
                        variant="outline"
                    >
                        {secondFactorCopy.regenerate}
                    </Button>
                    <Button
                        disabled={isImpersonating}
                        onClick={() => setOpenDialog("disable")}
                        type="button"
                        variant="outline"
                    >
                        {secondFactorCopy.disable}
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <SettingsSection
            description={secondFactorCopy.description}
            title={secondFactorCopy.title}
        >
            {body()}

            <AccountSecondFactorSetupDialog
                onOpenChange={(open) => (open ? null : closeDialog())}
                open={openDialog === "setup"}
            />

            <AccountSecondFactorCodeDialog
                accepts="any"
                codeLabel={secondFactorCopy.disableDialog.codeLabel}
                confirmLabel={secondFactorCopy.disableDialog.confirm}
                description={secondFactorCopy.disableDialog.description}
                destructive
                disabled={isImpersonating}
                isPending={disableMutation.isPending}
                onOpenChange={(open) => (open ? null : closeDialog())}
                onSubmit={async (code) => {
                    await disableMutation.mutateAsync({ code });
                    closeDialog();
                }}
                open={openDialog === "disable"}
                title={secondFactorCopy.disableDialog.title}
            />

            <AccountSecondFactorCodeDialog
                accepts="authenticator"
                codeLabel={secondFactorCopy.regenerateDialog.codeLabel}
                confirmLabel={secondFactorCopy.regenerateDialog.confirm}
                description={secondFactorCopy.regenerateDialog.description}
                disabled={isImpersonating}
                isPending={regenerateMutation.isPending}
                onOpenChange={(open) =>
                    open || regeneratedCodes ? null : closeDialog()
                }
                onSubmit={async (code) => {
                    const { recoveryCodes } =
                        await regenerateMutation.mutateAsync({ code });
                    setRegeneratedCodes(recoveryCodes);
                }}
                open={openDialog === "regenerate"}
                result={
                    regeneratedCodes ? (
                        <AccountRecoveryCodes
                            codes={regeneratedCodes}
                            onDone={closeDialog}
                        />
                    ) : undefined
                }
                title={
                    regeneratedCodes
                        ? secondFactorCopy.setup.stepRecovery.title
                        : secondFactorCopy.regenerateDialog.title
                }
            />
        </SettingsSection>
    );
}

"use client";

import { UserRoleLevel } from "@repo/auth/types";
import { Button } from "@repo/design-system/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { Select } from "@repo/design-system/components/ui/select";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionaryForLocale } from "@repo/internationalization/client";
import { UserType, type UserWithAuthDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { ChevronDownIcon, ShieldCheckIcon, UserIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { UserPicker } from "@/shared/components/ui/UserPicker";
import { findFirstCommonUser } from "@/shared/hooks/useListUsers";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { commonAreaLabel } from "@/shared/lib/commonAreaLabel";
import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";
import {
    shouldRenderImpersonationPicker,
    shouldRenderPanelControls,
} from "@/shared/lib/panelState";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { usePanelState } from "@/shared/stores/panelStore";

type PanelNavbarControlsProps = {
    /** Only the popover trigger, at every width: for bars that also carry navigation links. */
    compact?: boolean;
};

export default function PanelNavbarControls({
    compact = false,
}: PanelNavbarControlsProps) {
    const params = useParams();
    const locale = typeof params.locale === "string" ? params.locale : "pt-br";
    const { dictionary, locale: dictionaryLocale } =
        getDictionaryForLocale(locale);
    const navbarCopy = dictionary.apps.app.pages.navbar;

    const {
        profileKind,
        panelRequestRole,
        impersonatedFirebaseUid,
        impersonatedLabel,
        setPanelEnvironment,
        setImpersonatedUser,
    } = useAuthRequestPanel();

    // Pure, snapshot-driven: the server seeds the panel state, so these are already
    // correct on the first paint and never flip while a request is in flight.
    const canSwitchEnvironment = shouldRenderPanelControls(profileKind);
    const showImpersonationSelect = shouldRenderImpersonationPicker(
        profileKind,
        panelRequestRole
    );

    const environmentOptions = useMemo(
        () => [
            {
                value: UserRoleLevel.ADMIN,
                label: navbarCopy.environmentAdmin,
                icon: <ShieldCheckIcon className="size-4" />,
            },
            {
                value: UserRoleLevel.COMMON,
                label: commonAreaLabel(navbarCopy),
                icon: <UserIcon className="size-4" />,
            },
        ],
        [navbarCopy]
    );

    // While impersonating, the account answers for the person being impersonated.
    const { data: account } = useMyAccount();
    const sdkAuthorized = usePanelState((state) => state.sdkAuthorized);
    const { errorAlert } = useAlert();
    const [isEnteringCommon, setIsEnteringCommon] = useState(false);

    const enterCommonPanel = async () => {
        setIsEnteringCommon(true);
        try {
            const user = await findFirstCommonUser();
            if (user) {
                setPanelEnvironment(
                    UserRoleLevel.COMMON,
                    impersonationTargetOf(user)
                );
            } else {
                errorAlert(navbarCopy.noCommonUsers);
            }
        } catch (error) {
            errorAlert(
                handleClientError(new FormattedError(error, dictionaryLocale))
            );
        } finally {
            setIsEnteringCommon(false);
        }
    };

    const handleEnvironmentChange = (value: string) => {
        if (value === UserRoleLevel.COMMON) {
            enterCommonPanel();
            return;
        }
        setPanelEnvironment(value as UserRoleLevel);
    };

    const handleImpersonatedUserChange = (user: UserWithAuthDTO) => {
        if (user.reference_id === impersonatedFirebaseUid) {
            return;
        }
        const target = impersonationTargetOf(user);
        // `setImpersonatedUser` updates the cookies and calls `router.refresh()`, so
        // the Server Components re-run with the new subject without a full reload.
        setImpersonatedUser(target.uid, target.label);
    };

    /** The saved name, else the account's, else the start of the uid. Never someone else. */
    const impersonatedName = () => {
        if (!impersonatedFirebaseUid) {
            return null;
        }
        if (impersonatedLabel) {
            return impersonatedLabel;
        }
        return impersonationTargetOf(
            account?.reference_id === impersonatedFirebaseUid
                ? account
                : {
                      reference_id: impersonatedFirebaseUid,
                      displayName: null,
                      email: "",
                  }
        ).label;
    };

    if (!canSwitchEnvironment) {
        return null;
    }

    // Entering the common panel asks the API who to act as.
    const environmentDisabled = isEnteringCommon || !sdkAuthorized;

    const currentEnvironmentOption =
        environmentOptions.find(
            (option) => option.value === panelRequestRole
        ) ?? environmentOptions[0];

    const impersonatedTriggerLabel =
        panelRequestRole === UserRoleLevel.COMMON ? impersonatedName() : null;

    const userPicker = (triggerClassName: string) => (
        <UserPicker
            isSelected={(user) => user.reference_id === impersonatedFirebaseUid}
            label={navbarCopy.actingAsUserLabel}
            onSelect={handleImpersonatedUserChange}
            placeholder={navbarCopy.selectUserPlaceholder}
            selectedLabel={impersonatedName()}
            triggerClassName={triggerClassName}
            type={UserType.COMMON}
        />
    );

    // Both layouts are rendered and swapped by CSS breakpoint, so the server HTML already
    // matches the viewport and nothing flips after hydration.
    return (
        <>
            <div
                className={cn(
                    "flex min-w-0 items-center gap-2 pl-2",
                    !compact && "md:hidden"
                )}
            >
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            className={cn(
                                "h-9 min-w-0 shrink justify-between gap-2 bg-sidebar-border px-3",
                                compact
                                    ? "max-w-[min(40vw,16rem)]"
                                    : "max-w-[55vw]"
                            )}
                            type="button"
                            variant="ghost"
                        >
                            <span className="inline-flex min-w-0 items-center gap-2">
                                {currentEnvironmentOption?.icon}
                                <span className="truncate">
                                    {impersonatedTriggerLabel ??
                                        currentEnvironmentOption?.label}
                                </span>
                            </span>
                            <ChevronDownIcon
                                aria-hidden="true"
                                className="size-4 opacity-60"
                            />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        align="start"
                        className="flex w-[min(92vw,24rem)] flex-col gap-4 p-3"
                    >
                        <div className="flex flex-col gap-2">
                            <p className="font-medium text-sm">
                                {navbarCopy.environmentLabel}
                            </p>
                            <Select
                                aria-label={navbarCopy.environmentLabel}
                                disabled={environmentDisabled}
                                onValueChange={handleEnvironmentChange}
                                options={environmentOptions}
                                searchable={false}
                                triggerClassName="w-full"
                                value={panelRequestRole}
                            />
                        </div>
                        {showImpersonationSelect ? (
                            <div className="flex flex-col gap-2 border-t pt-4">
                                <p className="font-medium text-sm">
                                    {navbarCopy.actingAsUserLabel}
                                </p>
                                {userPicker("w-full")}
                            </div>
                        ) : null}
                    </PopoverContent>
                </Popover>
            </div>

            {/* The trigger defaults to `w-fit`, so a long display name would stretch the navbar.
                Alone, the environment trigger shrinks to fit; next to the user picker it would
                be squeezed to a sliver. */}
            {compact ? null : (
                <div className="hidden min-w-0 items-center gap-2 pl-2 md:flex">
                    <Select
                        aria-label={navbarCopy.environmentLabel}
                        disabled={environmentDisabled}
                        onValueChange={handleEnvironmentChange}
                        options={environmentOptions}
                        searchable={false}
                        triggerClassName={cn(
                            "w-[11rem]",
                            showImpersonationSelect
                                ? "shrink-0"
                                : "min-w-0 shrink"
                        )}
                        value={panelRequestRole}
                    />

                    {showImpersonationSelect
                        ? userPicker("w-[15rem] max-w-[45vw]")
                        : null}
                </div>
            )}
        </>
    );
}

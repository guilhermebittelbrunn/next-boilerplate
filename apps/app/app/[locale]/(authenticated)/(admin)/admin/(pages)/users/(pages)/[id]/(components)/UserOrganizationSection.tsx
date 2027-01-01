"use client";

import { getDictionary } from "@repo/internationalization/client";
import type { UserOverviewOrganizationDTO } from "@repo/sdk/src/types";
import Link from "next/link";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../../paths";
import { UserOverviewField } from "./UserOverviewField";

type UserOrganizationSectionProps = {
    organization: UserOverviewOrganizationDTO;
    personName: string | null;
};

/** An organization has no name of its own, so its owner is what identifies it. */
export function UserOrganizationSection({
    organization,
    personName,
}: UserOrganizationSectionProps) {
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const copy = dictionary.apps.app.pages.admin.users.overview.organization;
    const listCopy = dictionary.apps.app.pages.admin.users.list;
    const roles = dictionary.apps.app.pages.common.organization.members.roles;
    const routes = ADMIN_ROUTES(dictionary, locale);
    const { owner, role } = organization;

    const teamOf = (name: string | null) =>
        copy.teamOf.replace("{name}", name || listCopy.missingName);

    const identification = () => {
        if (role === "owner") {
            return teamOf(personName);
        }
        if (!owner) {
            return copy.ownerUnavailable;
        }
        return (
            <Link
                className="pressable hit-area rounded-sm text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                href={routes.users.overview(owner.id).url}
            >
                {teamOf(owner.displayName || owner.email)}
            </Link>
        );
    };

    return (
        <SettingsSection headingLevel={2} title={copy.title}>
            <p className="font-medium text-sm [overflow-wrap:anywhere]">
                {identification()}
            </p>
            <dl className="grid gap-4 sm:grid-cols-2">
                <UserOverviewField label={copy.role}>
                    {roles[role]}
                </UserOverviewField>
                <UserOverviewField label={copy.joinedAt}>
                    {formatDateTime(organization.joinedAt)}
                </UserOverviewField>
            </dl>
        </SettingsSection>
    );
}

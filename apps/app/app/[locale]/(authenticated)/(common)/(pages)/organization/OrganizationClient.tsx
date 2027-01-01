"use client";

import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { COMMON_ROUTES } from "../../paths";
import { InviteMemberForm } from "./(components)/InviteMemberForm";
import { LeaveOrganizationButton } from "./(components)/LeaveOrganizationButton";
import { OrganizationInvitationsTable } from "./(components)/OrganizationInvitationsTable";
import { OrganizationMembersTable } from "./(components)/OrganizationMembersTable";
import { useOrganization } from "./(hooks)/useOrganization";

export function OrganizationClient() {
    const { dictionary, locale } = getDictionary();
    const routes = COMMON_ROUTES(dictionary, locale);
    const organizationCopy = dictionary.apps.app.pages.common.organization;
    const {
        data: organization,
        isLoading,
        error,
        isFetching,
        refetch,
    } = useOrganization();

    const loadError = error
        ? handleClientError(new FormattedError(error, locale))
        : null;
    const viewerRole = organization?.viewerRole;
    const canManageTeam = viewerRole === "owner" || viewerRole === "admin";

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.organization.label}
            />
            <Container
                header={
                    <PageHeader
                        description={organizationCopy.description}
                        title={routes.organization.label}
                    />
                }
                loadError={loadError}
                loading={isLoading}
                onRetry={() => refetch()}
                retrying={isFetching}
                width="narrow"
            >
                <div className="flex w-full flex-col gap-6">
                    <ImpersonationReadOnlyNotice />
                    {canManageTeam ? <InviteMemberForm /> : null}
                    <OrganizationMembersTable viewerRole={viewerRole} />
                    {canManageTeam ? <OrganizationInvitationsTable /> : null}
                    {viewerRole && viewerRole !== "owner" ? (
                        <LeaveOrganizationButton />
                    ) : null}
                </div>
            </Container>
        </>
    );
}

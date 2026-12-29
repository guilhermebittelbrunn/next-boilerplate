"use client";

import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { queryKeys } from "@/shared/lib/queryKeys";
import { ADMIN_ROUTES } from "../../../../paths";
import { UserActionsMenu } from "../../(components)/UserActionsMenu";
import { useFindUserOverviewById } from "../../(hooks)/useFindUserOverviewById";
import { useUserCrud } from "../../(hooks)/useUserCrud";
import { UserAccountSection } from "./(components)/UserAccountSection";
import { UserBillingSection } from "./(components)/UserBillingSection";
import { UserOrganizationSection } from "./(components)/UserOrganizationSection";
import { UserRecentEventsSection } from "./(components)/UserRecentEventsSection";

export function UserOverviewClient() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const { deleteUserMutation, toggleUserStatusMutation } = useUserCrud();

    // Archiving refetches every active user query, and an archived profile answers 404.
    const archiving =
        deleteUserMutation.isPending || deleteUserMutation.isSuccess;
    const {
        data: overview,
        isLoading,
        error,
        isFetching,
        refetch,
    } = useFindUserOverviewById(id, { enabled: !archiving });

    // A cached copy outlives a failed refetch, except when the person no longer exists.
    const loadError =
        error && (!overview || apiErrorCodeOf(error) === "USERS_NOT_FOUND")
            ? handleClientError(new FormattedError(error, locale))
            : null;
    const shown = loadError ? undefined : overview;
    const personName = shown
        ? (shown.user.displayName ?? shown.user.email)
        : null;
    const pageLabel = routes.users.overview(id).label;

    const archive = async () => {
        await deleteUserMutation.mutateAsync(id);
        router.replace(routes.users.list.url);
    };

    const toggleStatus = (disabled: boolean) =>
        toggleUserStatusMutation.mutate(
            { id, disabled },
            {
                onSettled: () =>
                    queryClient.invalidateQueries({
                        queryKey: queryKeys.auditEvents.recentByUser(id),
                    }),
            }
        );

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                    {
                        label: routes.users.list.label,
                        href: routes.users.list.url,
                    },
                ]}
                page={pageLabel}
            />
            <Container
                header={
                    <PageHeader
                        actions={
                            shown ? (
                                <UserActionsMenu
                                    editUrl={`${routes.users.update(id).url}?from=overview`}
                                    onArchive={archive}
                                    user={shown.user}
                                />
                            ) : null
                        }
                        title={personName || pageLabel}
                    />
                }
                loadError={loadError}
                loading={isLoading}
                onRetry={() => refetch()}
                retrying={isFetching}
                width="narrow"
            >
                {shown ? (
                    <div className="flex w-full flex-col gap-6">
                        <UserAccountSection
                            onToggleStatus={toggleStatus}
                            statusPending={toggleUserStatusMutation.isPending}
                            user={shown.user}
                        />
                        {shown.billing ? (
                            <UserBillingSection billing={shown.billing} />
                        ) : null}
                        {shown.organization ? (
                            <UserOrganizationSection
                                organization={shown.organization}
                                personName={personName}
                            />
                        ) : null}
                        <UserRecentEventsSection userId={id} />
                    </div>
                ) : null}
            </Container>
        </>
    );
}

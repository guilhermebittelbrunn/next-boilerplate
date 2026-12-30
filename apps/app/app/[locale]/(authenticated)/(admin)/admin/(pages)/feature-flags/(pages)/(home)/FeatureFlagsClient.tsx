"use client";

import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { ToggleRightIcon } from "lucide-react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { ADMIN_ROUTES } from "../../../../paths";
import { FeatureFlagForm } from "../../(components)/FeatureFlagForm";
import type { FeatureFlagCopy } from "../../(components)/featureFlagCopy";
import { useListFeatureFlags } from "../../(hooks)/useListFeatureFlags";

export function FeatureFlagsClient() {
    const { dictionary, locale } = getDictionary();
    const featureFlagsCopy = dictionary.apps.app.pages.admin.featureFlags;
    const flagCopy: FeatureFlagCopy = featureFlagsCopy.flags;
    const routes = ADMIN_ROUTES(dictionary, locale);
    const {
        data: flags,
        isLoading,
        error,
        refetch,
        isFetching,
    } = useListFeatureFlags();

    // A failed background refetch keeps the forms: what they show was read from the API.
    const loadError =
        error && !flags
            ? handleClientError(new FormattedError(error, locale))
            : null;

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.featureFlags.list.label}
            />
            <Container
                header={
                    <PageHeader
                        description={featureFlagsCopy.description}
                        title={featureFlagsCopy.title}
                    />
                }
                loadError={loadError}
                loading={isLoading}
                onRetry={() => refetch()}
                retrying={isFetching}
                width="narrow"
            >
                {flags?.length === 0 ? (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <ToggleRightIcon aria-hidden="true" />
                            </EmptyMedia>
                            <EmptyTitle>
                                {featureFlagsCopy.empty.title}
                            </EmptyTitle>
                            <EmptyDescription>
                                {featureFlagsCopy.empty.description}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="flex flex-col gap-6">
                        {flags?.map((flag) => (
                            <SettingsSection
                                description={flagCopy[flag.key].description}
                                headingLevel={2}
                                key={flag.key}
                                title={flagCopy[flag.key].name}
                            >
                                <FeatureFlagForm flag={flag} />
                            </SettingsSection>
                        ))}
                    </div>
                )}
            </Container>
        </>
    );
}

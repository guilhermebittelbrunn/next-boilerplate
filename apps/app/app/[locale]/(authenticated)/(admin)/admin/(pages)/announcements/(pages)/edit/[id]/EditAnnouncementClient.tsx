"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
    Alert,
    AlertDescription,
} from "@repo/design-system/components/ui/alert";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { resolveLocale } from "@repo/internationalization/utils";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { InfoIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { ADMIN_ROUTES } from "../../../../../paths";
import { AnnouncementFormFields } from "../../../(components)/AnnouncementFormFields";
import { useAnnouncementCrud } from "../../../(hooks)/useAnnouncementCrud";
import { useFindAnnouncementById } from "../../../(hooks)/useFindAnnouncementById";
import {
    type AnnouncementFormValues,
    buildAnnouncementFormSchema,
    EMPTY_ANNOUNCEMENT_FORM,
    toAnnouncementFormValues,
    toAnnouncementRequest,
} from "../../../(validations)/announcementFormSchema";

export function EditAnnouncementClient() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.announcements;

    const {
        data: announcement,
        error,
        isLoading,
        isError,
        isFetching,
        refetch,
    } = useFindAnnouncementById(id);
    const { updateAnnouncementMutation } = useAnnouncementCrud();
    const ended = announcement?.status === "ended";
    const defaultLocale = announcement?.defaultLocale ?? resolveLocale(null);

    const schema = useMemo(
        () => buildAnnouncementFormSchema(dictionary, defaultLocale),
        [dictionary, defaultLocale]
    );

    const form = useForm<AnnouncementFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_ANNOUNCEMENT_FORM,
    });

    useEffect(() => {
        if (announcement) {
            form.reset(toAnnouncementFormValues(announcement));
        }
    }, [announcement, form]);

    const goToList = () => router.push(routes.announcements.list.url);

    const onSubmit = (values: AnnouncementFormValues) => {
        updateAnnouncementMutation.mutate(
            { id, ...toAnnouncementRequest(values, defaultLocale) },
            { onSuccess: goToList }
        );
    };

    const loadError =
        apiErrorCodeOf(error) === "ANNOUNCEMENT_NOT_FOUND"
            ? handleClientError(new FormattedError(error, locale))
            : copy.messages.loadError;

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                    {
                        label: routes.announcements.list.label,
                        href: routes.announcements.list.url,
                    },
                ]}
                page={routes.announcements.update(id).label}
            />
            <Container
                contentOnly
                header={
                    <PageHeader title={routes.announcements.update(id).label} />
                }
                loadError={isError ? loadError : null}
                loading={isLoading && !isError}
                onRetry={() => refetch()}
                retrying={isFetching}
                showGoBack={ended}
                width="narrow"
            >
                {announcement ? (
                    <Form {...form}>
                        <form
                            className="flex w-full flex-col gap-4"
                            noValidate
                            onSubmit={form.handleSubmit(onSubmit)}
                        >
                            {ended ? (
                                <Alert role="status">
                                    <InfoIcon aria-hidden="true" />
                                    <AlertDescription>
                                        {copy.form.endedNotice}
                                    </AlertDescription>
                                </Alert>
                            ) : null}
                            <FormSurface>
                                <fieldset className="contents" disabled={ended}>
                                    <FormContainer>
                                        <AnnouncementFormFields
                                            defaultLocale={defaultLocale}
                                        />
                                    </FormContainer>
                                </fieldset>
                            </FormSurface>
                            {ended ? null : (
                                <Footer
                                    className="mt-2"
                                    confirmLabel={copy.form.save}
                                    disabled={
                                        updateAnnouncementMutation.isPending
                                    }
                                    isLoading={
                                        updateAnnouncementMutation.isPending
                                    }
                                    onBack={goToList}
                                />
                            )}
                        </form>
                    </Form>
                ) : null}
            </Container>
        </>
    );
}

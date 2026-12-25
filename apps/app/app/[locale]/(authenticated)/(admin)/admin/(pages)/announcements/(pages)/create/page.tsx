"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { resolveLocale } from "@repo/internationalization/utils";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { ADMIN_ROUTES } from "../../../../paths";
import { AnnouncementFormFields } from "../../(components)/AnnouncementFormFields";
import { useAnnouncementCrud } from "../../(hooks)/useAnnouncementCrud";
import {
    type AnnouncementFormValues,
    buildAnnouncementFormSchema,
    EMPTY_ANNOUNCEMENT_FORM,
    toAnnouncementRequest,
    toLocalFields,
} from "../../(validations)/announcementFormSchema";

export default function CreateAnnouncementPage() {
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.announcements;
    const defaultLocale = resolveLocale(undefined);
    const { createAnnouncementMutation } = useAnnouncementCrud();

    const schema = useMemo(
        () => buildAnnouncementFormSchema(dictionary, defaultLocale),
        [dictionary, defaultLocale]
    );

    const form = useForm<AnnouncementFormValues>({
        resolver: zodResolver(schema),
        defaultValues: EMPTY_ANNOUNCEMENT_FORM,
    });

    // After mount: the server's clock and time zone are not the browser's.
    useEffect(() => {
        const now = toLocalFields(new Date().toISOString());
        form.setValue("startDate", now.date);
        form.setValue("startTime", now.time);
    }, [form]);

    const onSubmit = (values: AnnouncementFormValues) => {
        createAnnouncementMutation.mutate(
            toAnnouncementRequest(values, defaultLocale),
            { onSuccess: () => router.push(routes.announcements.list.url) }
        );
    };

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
                page={routes.announcements.create.label}
            />
            <Container
                contentOnly
                header={
                    <PageHeader title={routes.announcements.create.label} />
                }
                width="narrow"
            >
                <Form {...form}>
                    <form
                        className="flex w-full flex-col gap-4"
                        noValidate
                        onSubmit={form.handleSubmit(onSubmit)}
                    >
                        <FormSurface>
                            <FormContainer>
                                <AnnouncementFormFields
                                    defaultLocale={defaultLocale}
                                />
                            </FormContainer>
                        </FormSurface>
                        <Footer
                            className="mt-2"
                            confirmLabel={copy.form.save}
                            disabled={createAnnouncementMutation.isPending}
                            isLoading={createAnnouncementMutation.isPending}
                            onBack={() =>
                                router.push(routes.announcements.list.url)
                            }
                        />
                    </form>
                </Form>
            </Container>
        </>
    );
}

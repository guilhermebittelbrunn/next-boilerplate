"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useAttachments } from "@/shared/hooks/useAttachments";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../../paths";
import { EntityFormFields } from "../../../(components)/EntityFormFields";
import { useEntityCrud } from "../../../(hooks)/useEntityCrud";
import { useFindEntityById } from "../../../(hooks)/useFindEntityById";
import {
    buildEntityFormSchema,
    type EntityFormValues,
    resolveEntityGenreFormValue,
} from "../../../(validations)/entityFormSchema";

export function EditEntityClient() {
    const params = useParams<{ id: string }>();
    const id = typeof params.id === "string" ? params.id : undefined;
    const router = useRouter();
    const { isImpersonating } = useAuthRequestPanel();
    const { dictionary, locale } = getDictionary();
    const routes = COMMON_ROUTES(dictionary, locale);

    const entitiesForm = dictionary.apps.app.pages.common.entities.form;
    const entityMessages = dictionary.apps.app.pages.common.entities.messages;

    const {
        data: entity,
        isLoading,
        isError,
        isFetching,
        refetch,
    } = useFindEntityById(id);
    const { updateEntityMutation } = useEntityCrud();
    const { uploadFile, isUploading } = useFileUpload({
        scope: "organization",
    });

    const { uploadAttachment, downloadAttachment } = useAttachments(
        entitiesForm.attachments.errors
    );
    const [isAttaching, setIsAttaching] = useState(false);

    const schema = useMemo(
        () => buildEntityFormSchema(dictionary),
        [dictionary]
    );

    const form = useForm<EntityFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            name: "",
            description: "",
            type: EntityType.CUSTOMER,
            photo: "",
            attachments: [],
            genre: resolveEntityGenreFormValue(null),
            birthdate: "",
            enabled: true,
        },
    });
    const { isDirty } = form.formState;
    const { confirmNavigation } = useUnsavedChangesGuard(
        isDirty || isAttaching
    );

    useEffect(() => {
        // A refetch must not throw away unsaved changes, uploaded files included.
        if (entity && !isDirty) {
            form.reset({
                name: entity.name,
                description: entity.description,
                type: entity.type,
                photo: entity.photo ?? "",
                attachments: entity.attachments,
                genre: resolveEntityGenreFormValue(entity.genre),
                birthdate: entity.birthdate ?? "",
                enabled: entity.enabled,
            });
        }
    }, [entity, form, isDirty]);

    const onSubmit = (values: EntityFormValues) => {
        if (entity && !isAttaching) {
            updateEntityMutation.mutate(
                {
                    ...values,
                    id: entity.id,
                    initialAttachments: (form.formState.defaultValues
                        ?.attachments ?? []) as EntityFormValues["attachments"],
                },
                {
                    onSuccess: () => router.push(routes.entities.list.url),
                }
            );
        }
    };

    const pageTitle = id
        ? routes.entities.update(id).label
        : routes.entities.list.label;

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                    {
                        label: routes.entities.list.label,
                        href: routes.entities.list.url,
                    },
                ]}
                page={pageTitle}
            />
            <Container
                contentOnly
                header={<PageHeader title={pageTitle} />}
                loadError={isError ? entityMessages.loadError : null}
                loading={isLoading && !isError}
                onRetry={() => refetch()}
                retrying={isFetching}
                width="narrow"
            >
                {entity ? (
                    <Form {...form}>
                        <form
                            className="flex w-full flex-col gap-4"
                            onSubmit={form.handleSubmit(onSubmit)}
                        >
                            <ImpersonationReadOnlyNotice />
                            <FormSurface>
                                <FormContainer>
                                    <EntityFormFields
                                        attachments={{
                                            disabled:
                                                isImpersonating ||
                                                updateEntityMutation.isPending,
                                            downloadableIds:
                                                entity.attachments.map(
                                                    (item) => item.id
                                                ),
                                            onDownload: (item) =>
                                                downloadAttachment(
                                                    entity.id,
                                                    item
                                                ),
                                            onUploadingChange: setIsAttaching,
                                            upload: uploadAttachment,
                                        }}
                                        createdAtLabel={entitiesForm.createdAt}
                                        createdAtValue={entity.createdAt}
                                        mode="update"
                                        photoPreviewUrl={entity.photoUrl}
                                        uploadPhoto={uploadFile}
                                    />
                                </FormContainer>
                            </FormSurface>
                            <Footer
                                className="mt-2"
                                confirmLabel={entitiesForm.save}
                                disabled={
                                    updateEntityMutation.isPending ||
                                    !entity ||
                                    isImpersonating ||
                                    isUploading ||
                                    isAttaching
                                }
                                isLoading={updateEntityMutation.isPending}
                                onBack={() =>
                                    confirmNavigation(routes.entities.list.url)
                                }
                            />
                        </form>
                    </Form>
                ) : null}
            </Container>
        </>
    );
}

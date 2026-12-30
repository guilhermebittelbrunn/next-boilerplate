"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { PlanGate } from "@/shared/components/ui/PlanGate";
import { useAttachments } from "@/shared/hooks/useAttachments";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { entityPlanRequirement } from "@/shared/lib/entityPlanRequirement";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../paths";
import { EntityFormFields } from "../../(components)/EntityFormFields";
import { useEntityCrud } from "../../(hooks)/useEntityCrud";
import {
    buildEntityFormSchema,
    type EntityFormValues,
    entityGenreUnset,
} from "../../(validations)/entityFormSchema";

export default function CreateEntityPage() {
    const router = useRouter();
    const { isImpersonating } = useAuthRequestPanel();
    const { dictionary, locale } = getDictionary();
    const routes = COMMON_ROUTES(dictionary, locale);
    const entitiesForm = dictionary.apps.app.pages.common.entities.form;
    const { createEntityMutation } = useEntityCrud();
    const { uploadFile, isUploading } = useFileUpload({
        scope: "organization",
    });

    const { uploadAttachment } = useAttachments(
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
            genre: entityGenreUnset,
            birthdate: "",
            enabled: true,
        },
    });
    const { confirmNavigation } = useUnsavedChangesGuard(
        form.formState.isDirty || isAttaching
    );

    const onSubmit = (values: EntityFormValues) => {
        if (isAttaching) {
            return;
        }
        createEntityMutation.mutate(values, {
            onSuccess: () => router.push(routes.entities.list.url),
        });
    };

    const planRequirement = entityPlanRequirement();

    const createForm = (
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
                                    createEntityMutation.isPending,
                                onUploadingChange: setIsAttaching,
                                upload: uploadAttachment,
                            }}
                            mode="create"
                            uploadPhoto={uploadFile}
                        />
                    </FormContainer>
                </FormSurface>
                <Footer
                    className="mt-2"
                    confirmLabel={entitiesForm.save}
                    disabled={isImpersonating || isUploading || isAttaching}
                    isLoading={createEntityMutation.isPending}
                    onBack={() => confirmNavigation(routes.entities.list.url)}
                    showBack
                />
            </form>
        </Form>
    );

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
                page={routes.entities.create.label}
            />
            <Container
                contentOnly
                header={<PageHeader title={routes.entities.create.label} />}
                width="narrow"
            >
                {planRequirement ? (
                    <PlanGate
                        loadingFallback={<FormSkeleton />}
                        requirement={planRequirement}
                    >
                        {createForm}
                    </PlanGate>
                ) : (
                    createForm
                )}
            </Container>
        </>
    );
}

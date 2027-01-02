"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { UserType } from "@repo/sdk/src/types";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "@repo/shared/utils/helpers/passwordRefusal";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { ADMIN_ROUTES } from "../../../../paths";
import { UserFormFields } from "../../(components)/UserFormFields";
import { useListUserInvitations } from "../../(hooks)/useListUserInvitations";
import { useUserCrud } from "../../(hooks)/useUserCrud";
import { useUserInvitationActions } from "../../(hooks)/useUserInvitationActions";
import {
    buildCreateUserFormSchema,
    buildInviteUserFormSchema,
    type CreateUserFormValues,
    type InviteUserFormValues,
} from "../../(validations)/userFormSchema";

function PasswordUserForm() {
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const adminUsersForm = dictionary.apps.app.pages.admin.users.form;
    const { createUserMutation } = useUserCrud();

    const schema = useMemo(
        () => buildCreateUserFormSchema(dictionary),
        [dictionary]
    );

    const form = useForm<CreateUserFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            password: "",
            confirmPassword: "",
            displayName: "",
            type: UserType.COMMON,
        },
    });

    const onSubmit = (values: CreateUserFormValues) => {
        createUserMutation.mutate(values, {
            onSuccess: () => router.push(routes.users.list.url),
            onError: (error) => {
                if (isPasswordCompromised(error)) {
                    showPasswordCompromised(form, error, locale);
                }
            },
        });
    };

    return (
        <Form {...form}>
            <form
                className="flex w-full flex-col gap-4"
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
            >
                <FormSurface>
                    <FormContainer>
                        <UserFormFields mode="create" />
                    </FormContainer>
                </FormSurface>
                <Footer
                    className="mt-2"
                    confirmLabel={adminUsersForm.save}
                    isLoading={createUserMutation.isPending}
                    onBack={() => router.push(routes.users.list.url)}
                    showBack
                />
            </form>
        </Form>
    );
}

function InviteUserForm() {
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const adminUsersForm = dictionary.apps.app.pages.admin.users.form;
    const { inviteUserMutation } = useUserInvitationActions();

    const schema = useMemo(
        () => buildInviteUserFormSchema(dictionary),
        [dictionary]
    );

    const form = useForm<InviteUserFormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            email: "",
            displayName: "",
            type: UserType.COMMON,
        },
    });

    const onSubmit = (values: InviteUserFormValues) => {
        inviteUserMutation.mutate(
            { ...values, displayName: values.displayName || undefined },
            { onSuccess: () => router.push(routes.users.list.url) }
        );
    };

    return (
        <Form {...form}>
            <form
                className="flex w-full flex-col gap-4"
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
            >
                <p className="text-pretty text-muted-foreground text-sm">
                    {adminUsersForm.invite.hint}
                </p>
                <FormSurface>
                    <FormContainer>
                        <UserFormFields mode="invite" />
                    </FormContainer>
                </FormSurface>
                <Footer
                    className="mt-2"
                    confirmLabel={adminUsersForm.invite.submit}
                    isLoading={inviteUserMutation.isPending}
                    onBack={() => router.push(routes.users.list.url)}
                    showBack
                />
            </form>
        </Form>
    );
}

export function CreateUserClient() {
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const messages = dictionary.apps.app.pages.admin.users.messages;
    // Which form applies depends on the server's email configuration, so neither one
    // shows before the answer arrives.
    const { data, isError, isFetching, refetch } = useListUserInvitations();

    const renderForm = () => {
        if (data) {
            return data.enabled ? <InviteUserForm /> : <PasswordUserForm />;
        }
        return (
            <FormSurface>
                <FormSkeleton />
            </FormSurface>
        );
    };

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
                page={routes.users.create.label}
            />
            <Container
                contentOnly
                header={<PageHeader title={routes.users.create.label} />}
                loadError={
                    isError && !data ? messages.invitationsLoadError : null
                }
                onRetry={() => refetch()}
                retrying={isFetching}
                width="narrow"
            >
                {renderForm()}
            </Container>
        </>
    );
}

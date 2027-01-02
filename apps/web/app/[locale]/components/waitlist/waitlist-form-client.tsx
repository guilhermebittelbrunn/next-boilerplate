"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { useAnalyticsEvent } from "@repo/analytics/events-context";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@repo/design-system/components/ui/form";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import type { WaitlistSource } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { apiClient } from "@/shared/lib/client";
import { WAITLIST_ANCHOR_ID } from "@/shared/lib/prelaunch";
import { readWebSignupOrigin } from "@/shared/lib/signupOrigin";
import {
    buildWaitlistFormSchema,
    type WaitlistFormValues,
} from "./validations/waitlist";

type WaitlistFormClientProps = {
    readonly available: boolean;
    readonly source: WaitlistSource;
    readonly className?: string;
};

export const WaitlistFormClient = ({
    available,
    source,
    className,
}: WaitlistFormClientProps) => {
    const { dictionary, locale } = getDictionary();
    const waitlistCopy = dictionary.apps.web.pages.waitlist;
    const privacyTitle = dictionary.apps.web.pages.legal.privacy.meta.title;
    const { errorAlert } = useAlert();
    const trackEvent = useAnalyticsEvent();

    const schema = useMemo(
        () => buildWaitlistFormSchema(dictionary),
        [dictionary]
    );
    const form = useForm<WaitlistFormValues>({
        resolver: zodResolver(schema),
        defaultValues: { email: "", consent: false, website: "" },
    });

    // `isPending` only changes on the next render, so two submits fired in the same
    // task would both read it as false and send the sign-up twice.
    const sendingRef = useRef(false);
    const join = useMutation({
        mutationFn: ({ email, website }: WaitlistFormValues) =>
            apiClient.waitlist.join({
                email,
                consent: true,
                source,
                locale,
                website: website || undefined,
                signupOrigin: readWebSignupOrigin(),
            }),
        onError: (error) => {
            const message = handleClientError(
                new FormattedError(error, locale)
            );
            errorAlert(message);
            form.setError("root", { message });
        },
        onSuccess: () =>
            trackEvent(ANALYTICS_EVENT.generateLead, { form: "waitlist" }),
        onSettled: () => {
            sendingRef.current = false;
        },
    });

    const sentTitleRef = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (join.isSuccess) {
            sentTitleRef.current?.focus();
        }
    }, [join.isSuccess]);

    const onSubmit = (values: WaitlistFormValues) => {
        if (sendingRef.current) {
            return;
        }
        sendingRef.current = true;
        join.mutate(values);
    };

    const renderBody = () => {
        if (!available) {
            return (
                <div className="flex flex-col gap-1">
                    <p className="font-medium">
                        {waitlistCopy.unavailable.title}
                    </p>
                    <p className="text-muted-foreground text-sm">
                        {waitlistCopy.unavailable.description}
                    </p>
                </div>
            );
        }

        if (join.isSuccess) {
            return (
                <output className="flex flex-col gap-1">
                    <span
                        className="font-medium outline-none"
                        ref={sentTitleRef}
                        tabIndex={-1}
                    >
                        {waitlistCopy.sent.title}
                    </span>
                    <span className="text-pretty text-muted-foreground text-sm">
                        {waitlistCopy.sent.description}
                    </span>
                </output>
            );
        }

        return (
            <Form {...form}>
                <form
                    aria-label={waitlistCopy.form.title}
                    className="flex flex-col gap-4"
                    noValidate
                    onSubmit={form.handleSubmit(onSubmit)}
                >
                    <HookFormInput
                        autoComplete="email"
                        label={waitlistCopy.form.email}
                        name="email"
                        placeholder={waitlistCopy.form.emailPlaceholder}
                        spellCheck={false}
                        type="email"
                    />
                    <FormField
                        control={form.control}
                        name="consent"
                        render={({ field, fieldState }) => (
                            <FormItem className="gap-1.5">
                                <div className="flex items-start gap-3">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            className="mt-0.5"
                                            name={field.name}
                                            onBlur={field.onBlur}
                                            onCheckedChange={(checked) =>
                                                field.onChange(checked === true)
                                            }
                                            ref={field.ref}
                                        />
                                    </FormControl>
                                    <FormLabel
                                        className="block font-normal text-muted-foreground text-sm leading-snug"
                                        invalid={Boolean(fieldState.error)}
                                    >
                                        {waitlistCopy.form.consent.before}{" "}
                                        <Link
                                            className="text-primary underline underline-offset-4 hover:decoration-2"
                                            href={`/${locale}/legal/privacy`}
                                        >
                                            {privacyTitle}
                                        </Link>
                                        {waitlistCopy.form.consent.after}
                                    </FormLabel>
                                </div>
                                <FormMessage
                                    message={fieldState.error?.message}
                                />
                            </FormItem>
                        )}
                    />
                    <input
                        aria-hidden="true"
                        autoComplete="off"
                        className="-left-[9999px] absolute size-px opacity-0"
                        tabIndex={-1}
                        type="text"
                        {...form.register("website")}
                    />
                    {form.formState.errors.root?.message ? (
                        <p className="text-destructive text-sm" role="alert">
                            {form.formState.errors.root.message}
                        </p>
                    ) : null}
                    <Button
                        className="w-full sm:w-auto sm:self-start"
                        disabled={join.isPending}
                        loading={join.isPending}
                        size="lg"
                        type="submit"
                    >
                        {waitlistCopy.form.cta}
                        <ArrowRight aria-hidden="true" />
                    </Button>
                </form>
            </Form>
        );
    };

    return (
        <section
            aria-labelledby={`${WAITLIST_ANCHOR_ID}-title`}
            className={cn(
                "relative flex w-full max-w-md scroll-mt-24 flex-col gap-4",
                className
            )}
            id={WAITLIST_ANCHOR_ID}
        >
            <div className="flex flex-col gap-1">
                <h2
                    className="font-semibold text-lg tracking-tight"
                    id={`${WAITLIST_ANCHOR_ID}-title`}
                >
                    {waitlistCopy.form.title}
                </h2>
                <p className="text-pretty text-muted-foreground text-sm">
                    {waitlistCopy.form.description}
                </p>
            </div>
            {renderBody()}
        </section>
    );
};

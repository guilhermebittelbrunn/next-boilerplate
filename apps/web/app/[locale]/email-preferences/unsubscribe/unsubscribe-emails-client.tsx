"use client";

import { Button } from "@repo/design-system/components/ui/button";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { useMutation } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState } from "react";
import { apiClient } from "@/shared/lib/client";
import { pageContainer } from "@/shared/lib/layout";

type UnsubscribeEmailsClientProps = {
    readonly token: string;
};

type Outcome = "done" | "expired" | null;

const Message = ({
    title,
    description,
    titleRef,
}: {
    readonly title: string;
    readonly description: string;
    readonly titleRef?: RefObject<HTMLHeadingElement | null>;
}) => (
    <>
        <h1
            className="rounded-sm font-semibold text-2xl tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            ref={titleRef}
            tabIndex={titleRef ? -1 : undefined}
        >
            {title}
        </h1>
        <p className="text-pretty text-muted-foreground">{description}</p>
    </>
);

export const UnsubscribeEmailsClient = ({
    token,
}: UnsubscribeEmailsClientProps) => {
    const { dictionary, locale } = getDictionary();
    const unsubscribeCopy =
        dictionary.apps.web.pages.emailPreferences.unsubscribe;
    const { errorAlert } = useAlert();
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [outcome, setOutcome] = useState<Outcome>(null);

    // The token is a credential: once the page holds it, it leaves the address bar so
    // it does not end up in the history, a shared screenshot or an analytics page view.
    useEffect(() => {
        if (token && window.location.search) {
            window.history.replaceState(null, "", window.location.pathname);
        }
    }, [token]);

    const sendingRef = useRef(false);
    const unsubscribe = useMutation({
        mutationFn: () => apiClient.account.unsubscribeEmails({ token }),
        onSuccess: () => setOutcome("done"),
        onError: (error) => {
            const formatted = new FormattedError(error, locale);
            if (formatted.status === HTTP_STATUS.NOT_FOUND) {
                setOutcome("expired");
                return;
            }
            const message = handleClientError(formatted);
            errorAlert(message);
            setErrorMessage(message);
        },
        onSettled: () => {
            sendingRef.current = false;
        },
    });

    const outcomeTitleRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (outcome) {
            outcomeTitleRef.current?.focus();
        }
    }, [outcome]);

    const onConfirm = () => {
        if (sendingRef.current) {
            return;
        }
        sendingRef.current = true;
        setErrorMessage(null);
        unsubscribe.mutate();
    };

    const renderContent = () => {
        if (!token) {
            return <Message {...unsubscribeCopy.invalid} />;
        }

        if (outcome) {
            return (
                <Message
                    {...unsubscribeCopy[outcome]}
                    titleRef={outcomeTitleRef}
                />
            );
        }

        return (
            <>
                <Message
                    description={unsubscribeCopy.description}
                    title={unsubscribeCopy.title}
                />
                {errorMessage ? (
                    <p className="text-destructive text-sm" role="alert">
                        {errorMessage}
                    </p>
                ) : null}
                <Button
                    className="w-full sm:w-auto sm:self-start"
                    disabled={unsubscribe.isPending}
                    loading={unsubscribe.isPending}
                    onClick={onConfirm}
                    size="lg"
                    type="button"
                >
                    {unsubscribeCopy.button}
                </Button>
            </>
        );
    };

    return (
        <div className={cn(pageContainer, "py-16 md:py-24")}>
            <div className="mx-auto flex w-full max-w-lg flex-col gap-4 rounded-xl bg-card p-6 shadow-card sm:p-8">
                {renderContent()}
            </div>
        </div>
    );
};

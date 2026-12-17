"use client";

import { Button } from "@repo/design-system/components/ui/button";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/shared/lib/client";
import { pageContainer } from "@/shared/lib/layout";

type LeaveWaitlistClientProps = {
    readonly token: string;
};

export const LeaveWaitlistClient = ({ token }: LeaveWaitlistClientProps) => {
    const { dictionary, locale } = getDictionary();
    const leaveCopy = dictionary.apps.web.pages.waitlist.leave;
    const { errorAlert } = useAlert();
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // The token is a credential: once the page holds it, it leaves the address bar so
    // it does not end up in the history, a shared screenshot or an analytics page view.
    useEffect(() => {
        if (token && window.location.search) {
            window.history.replaceState(null, "", window.location.pathname);
        }
    }, [token]);

    const leavingRef = useRef(false);
    const leave = useMutation({
        mutationFn: () => apiClient.waitlist.leave({ token }),
        onError: (error) => {
            const message = handleClientError(
                new FormattedError(error, locale)
            );
            errorAlert(message);
            setErrorMessage(message);
        },
        onSettled: () => {
            leavingRef.current = false;
        },
    });

    const doneTitleRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (leave.isSuccess) {
            doneTitleRef.current?.focus();
        }
    }, [leave.isSuccess]);

    const onLeave = () => {
        if (leavingRef.current) {
            return;
        }
        leavingRef.current = true;
        setErrorMessage(null);
        leave.mutate();
    };

    const renderContent = () => {
        if (!token) {
            return (
                <>
                    <h1 className="font-semibold text-2xl tracking-tight">
                        {leaveCopy.invalid.title}
                    </h1>
                    <p className="text-pretty text-muted-foreground">
                        {leaveCopy.invalid.description}
                    </p>
                </>
            );
        }

        if (leave.isSuccess) {
            return (
                <>
                    <h1
                        className="font-semibold text-2xl tracking-tight outline-none"
                        ref={doneTitleRef}
                        tabIndex={-1}
                    >
                        {leaveCopy.done.title}
                    </h1>
                    <p className="text-pretty text-muted-foreground">
                        {leaveCopy.done.description}
                    </p>
                </>
            );
        }

        return (
            <>
                <h1 className="font-semibold text-2xl tracking-tight">
                    {leaveCopy.title}
                </h1>
                <p className="text-pretty text-muted-foreground">
                    {leaveCopy.description}
                </p>
                {errorMessage ? (
                    <p className="text-destructive text-sm" role="alert">
                        {errorMessage}
                    </p>
                ) : null}
                <Button
                    className="w-full sm:w-auto sm:self-start"
                    disabled={leave.isPending}
                    loading={leave.isPending}
                    onClick={onLeave}
                    size="lg"
                    type="button"
                    variant="destructive"
                >
                    {leaveCopy.button}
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

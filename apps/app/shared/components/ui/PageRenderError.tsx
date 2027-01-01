"use client";

import { getDictionary } from "@repo/internationalization/client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { Container } from "@/shared/components/ui/Container";
import { reportClientError } from "@/shared/lib/reportClientError";

type PageRenderErrorProps = {
    readonly error: unknown;
    readonly reset: () => void;
};

export default function PageRenderError({
    error,
    reset,
}: PageRenderErrorProps) {
    const { dictionary } = getDictionary();
    const router = useRouter();

    useEffect(() => reportClientError(error), [error]);

    // `reset` alone re-renders with the cached server payload; refreshing first
    // re-runs the Server Components that may have thrown.
    const retry = () =>
        startTransition(() => {
            router.refresh();
            reset();
        });

    return (
        <Container
            loadError={dictionary.apps.app.pages.common.globalError.pageError}
            onRetry={retry}
        />
    );
}

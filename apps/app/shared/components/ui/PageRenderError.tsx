"use client";

import { getDictionary } from "@repo/internationalization/client";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Container } from "@/shared/components/ui/Container";

type PageRenderErrorProps = {
    readonly reset: () => void;
};

export default function PageRenderError({ reset }: PageRenderErrorProps) {
    const { dictionary } = getDictionary();
    const router = useRouter();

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

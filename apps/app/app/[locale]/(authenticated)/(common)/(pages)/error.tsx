"use client";

import PageRenderError from "@/shared/components/ui/PageRenderError";

export default function ErrorBoundary(props: {
    error: unknown;
    reset: () => void;
}) {
    return <PageRenderError error={props.error} reset={props.reset} />;
}

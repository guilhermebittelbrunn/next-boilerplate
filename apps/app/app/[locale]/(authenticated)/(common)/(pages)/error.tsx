"use client";

import PageRenderError from "@/shared/components/ui/PageRenderError";

export default function ErrorBoundary(props: { reset: () => void }) {
    return <PageRenderError reset={props.reset} />;
}

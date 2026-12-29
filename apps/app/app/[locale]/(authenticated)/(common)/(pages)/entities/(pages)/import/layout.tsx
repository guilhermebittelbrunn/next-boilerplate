import type { ReactNode } from "react";
import { panelPageMetadata } from "@/lib/server/panelMetadata";

export const generateMetadata = panelPageMetadata("/entities/import");

export default function ImportEntitiesLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    return children;
}

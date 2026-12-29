import type { ReactNode } from "react";
import { panelPageMetadata } from "@/lib/server/panelMetadata";

export const generateMetadata = panelPageMetadata(
    "/admin/announcements/create"
);

export default function CreateAnnouncementLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    return children;
}

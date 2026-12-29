import type { ReactNode } from "react";
import { panelPageMetadata } from "@/lib/server/panelMetadata";

export const generateMetadata = panelPageMetadata(
    "/admin/announcements/edit/[id]"
);

export default function EditAnnouncementLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    return children;
}

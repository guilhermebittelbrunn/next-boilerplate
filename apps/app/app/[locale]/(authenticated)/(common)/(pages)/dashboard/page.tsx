import { isSingleLayout } from "@repo/next-config/app-layout";
import { redirect } from "next/navigation";
import CommonHome from "../page";

type DashboardPageProperties = {
    readonly params: Promise<{ locale: string }>;
};

/**
 * In the `single` layout `/{locale}` is the landing, so the common home answers here.
 * In `split` the home stays at `/{locale}`; a temporary redirect keeps links working
 * without a browser caching it across a layout switch.
 */
export default async function DashboardPage({
    params,
}: DashboardPageProperties) {
    if (!isSingleLayout()) {
        const { locale } = await params;
        redirect(`/${locale}`);
    }
    return <CommonHome />;
}

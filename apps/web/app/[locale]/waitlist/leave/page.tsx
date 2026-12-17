import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { WEB_PATHS } from "../../paths";
import { LeaveWaitlistClient } from "./leave-waitlist-client";

type LeaveWaitlistPageProps = {
    readonly params: Promise<{ locale: string }>;
    readonly searchParams: Promise<{ token?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: Pick<LeaveWaitlistPageProps, "params">): Promise<Metadata> => {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.waitlist.leave.meta,
        locale,
        path: WEB_PATHS.waitlistLeave,
        indexable: false,
    });
};

export default async function LeaveWaitlistPage({
    searchParams,
}: LeaveWaitlistPageProps) {
    const { token } = await searchParams;

    return (
        <LeaveWaitlistClient token={typeof token === "string" ? token : ""} />
    );
}

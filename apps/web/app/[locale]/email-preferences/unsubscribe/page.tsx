import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { WEB_PATHS } from "../../paths";
import { UnsubscribeEmailsClient } from "./unsubscribe-emails-client";

type UnsubscribeEmailsPageProps = {
    readonly params: Promise<{ locale: string }>;
    readonly searchParams: Promise<{ token?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: Pick<UnsubscribeEmailsPageProps, "params">): Promise<Metadata> => {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.emailPreferences.unsubscribe.meta,
        locale,
        path: WEB_PATHS.emailUnsubscribe,
        indexable: false,
    });
};

export default async function UnsubscribeEmailsPage({
    searchParams,
}: UnsubscribeEmailsPageProps) {
    const { token } = await searchParams;

    return (
        <UnsubscribeEmailsClient
            token={typeof token === "string" ? token : ""}
        />
    );
}

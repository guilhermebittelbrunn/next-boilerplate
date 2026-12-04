import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { LegalDocument } from "../components/legal-document";

type LocalePageProps = {
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: LocalePageProps): Promise<Metadata> => {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.legal.terms.meta,
        locale,
        path: "/legal/terms",
    });
};

export default async function TermsPage({ params }: LocalePageProps) {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return <LegalDocument doc={dictionary.apps.web.pages.legal.terms} />;
}

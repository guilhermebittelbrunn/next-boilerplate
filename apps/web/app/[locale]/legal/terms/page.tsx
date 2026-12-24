import { getTranslations } from "@repo/internationalization/server";
import { getLegalDetails } from "@repo/next-config/legal-details";
import type { Metadata } from "next";
import { buildCompanyFacts, buildLegalUpdate } from "@/shared/lib/legalFacts";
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
    const legalCopy = dictionary.apps.web.pages.legal;
    const details = getLegalDetails();

    return (
        <LegalDocument
            doc={legalCopy.terms}
            facts={[buildCompanyFacts(legalCopy.company, details.company)]}
            updated={buildLegalUpdate(
                legalCopy.updatedAt,
                details.termsUpdatedAt,
                locale
            )}
        />
    );
}

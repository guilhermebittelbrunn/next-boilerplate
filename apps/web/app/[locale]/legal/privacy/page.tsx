import { getTranslations } from "@repo/internationalization/server";
import { getLegalDetails } from "@repo/next-config/legal-details";
import type { Metadata } from "next";
import {
    buildCompanyFacts,
    buildDpoFacts,
    buildLegalUpdate,
} from "@/shared/lib/legalFacts";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { resolvePrivacyChannel } from "@/shared/lib/privacyContact";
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
        meta: dictionary.apps.web.pages.legal.privacy.meta,
        locale,
        path: "/legal/privacy",
    });
};

export default async function PrivacyPage({ params }: LocalePageProps) {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    const legalCopy = dictionary.apps.web.pages.legal;
    const channel = resolvePrivacyChannel(locale, legalCopy.contact.formLabel);
    const details = getLegalDetails();

    return (
        <LegalDocument
            contact={{
                title: legalCopy.contact.title,
                description: legalCopy.contact.description,
                href: channel.href,
                label: channel.label,
            }}
            doc={legalCopy.privacy}
            facts={[
                buildCompanyFacts(legalCopy.company, details.company),
                buildDpoFacts(legalCopy.dpo, details.dpo, channel),
            ]}
            updated={buildLegalUpdate(
                legalCopy.updatedAt,
                details.privacyUpdatedAt,
                locale
            )}
        />
    );
}

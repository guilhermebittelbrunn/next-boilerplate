import { getTranslations } from "@repo/internationalization/server";
import { getBrand } from "@repo/next-config/brand";
import type { Metadata } from "next";
import { configuredApiUrl } from "@/shared/lib/apiUrl";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { ContactForm } from "./components/contact-form";

type LocalePageProps = {
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: LocalePageProps): Promise<Metadata> => {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.contact.meta,
        locale,
        path: "/contact",
    });
};

export default function Contact() {
    return (
        <ContactForm
            available={
                getBrand().supportEmail !== null && Boolean(configuredApiUrl())
            }
        />
    );
}

import { getDictionary } from "@repo/internationalization/server";
import { getBrand } from "@repo/next-config/brand";
import { JsonLd } from "@repo/seo/json-ld";
import { organizationSchema, websiteSchema } from "@repo/seo/schema";
import type { Metadata } from "next";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata, getWebBaseUrl } from "@/shared/lib/seo";
import { CTA } from "./components/cta";
import { FAQ } from "./components/faq";
import { Hero } from "./components/hero";
import { Inherits } from "./components/inherits";
import { Quality } from "./components/quality";
import { Steps } from "./components/steps";

type HomeProps = {
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: HomeProps): Promise<Metadata> => {
    ensureSupportedLocale((await params).locale);
    const { dictionary, locale } = await getDictionary();
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.home.meta,
        locale,
        path: "",
    });
};

export default async function Home({ params }: HomeProps) {
    ensureSupportedLocale((await params).locale);
    const { dictionary } = await getDictionary();
    const baseUrl = getWebBaseUrl();
    const brand = getBrand();

    return (
        <>
            <JsonLd
                code={organizationSchema({
                    name: brand.name,
                    url: baseUrl,
                    logo: brand.logoUrl ?? `${baseUrl}/icon.png`,
                })}
            />
            <JsonLd
                code={websiteSchema({
                    name: brand.name,
                    url: baseUrl,
                    description:
                        dictionary.apps.web.pages.home.meta.description,
                })}
            />
            <Hero />
            <Steps />
            <Inherits />
            <Quality />
            <FAQ />
            <CTA />
        </>
    );
}

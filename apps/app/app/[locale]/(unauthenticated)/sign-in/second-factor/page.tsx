import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { createMetadata } from "@repo/seo/metadata";
import type { Metadata } from "next";
import { SecondFactorChallenge } from "./components/SecondFactorChallenge";

type SecondFactorProps = {
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: SecondFactorProps): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return createMetadata(dictionary.apps.app.pages.signIn.secondFactor.meta);
};

export default function SecondFactorPage() {
    return <SecondFactorChallenge />;
}

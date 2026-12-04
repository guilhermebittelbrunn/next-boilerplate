import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { configuredApiUrl } from "@/shared/lib/apiUrl";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { SignUpForm } from "./components/sign-up-form";

type LocalePageProps = {
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: LocalePageProps): Promise<Metadata> => {
    const locale = ensureSupportedLocale((await params).locale);
    const dictionary = await getTranslations(locale);
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.signUp.meta,
        locale,
        path: "/sign-up",
        indexable: false,
    });
};

export default function SignUp() {
    return <SignUpForm available={Boolean(configuredApiUrl())} />;
}

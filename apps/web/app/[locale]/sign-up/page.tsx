import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { configuredApiUrl } from "@/shared/lib/apiUrl";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { isPrelaunchMode, waitlistHref } from "@/shared/lib/prelaunch";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { loadSignUpAccess } from "@/shared/lib/signUpAccess";
import { SignUpClosed } from "./components/sign-up-closed";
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

// Without this the build calls the API and freezes the sign-up mode into the page.
export const dynamic = "force-dynamic";

export default async function SignUp({ params }: LocalePageProps) {
    const locale = ensureSupportedLocale((await params).locale);
    const { mode, waitlist } = await loadSignUpAccess();
    // The anchor only exists on the pre-launch version of the home page.
    const waitlistLink =
        waitlist && isPrelaunchMode() ? waitlistHref(locale) : null;

    if (mode === "closed") {
        const dictionary = await getTranslations(locale);
        return (
            <SignUpClosed
                copy={dictionary.apps.web.pages.signUp.access}
                locale={locale}
                waitlistHref={waitlistLink}
            />
        );
    }

    return (
        <SignUpForm
            available={Boolean(configuredApiUrl())}
            inviteOnly={mode === "invite"}
            waitlistHref={mode === "invite" ? waitlistLink : null}
        />
    );
}

import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { createMetadata } from "@repo/seo/metadata";
import type { Metadata } from "next";
import { readSignUpAccess } from "@/lib/server/signUpAccess";
import { siteHomeUrl } from "@/shared/lib/siteHomeUrl";
import SignUpClosed from "./components/SignUpClosed";
import SignUpFormClient from "./components/SignUpFormClient";

type SignUpProps = {
    readonly params: Promise<{ locale: string }>;
    readonly searchParams: Promise<{ redirect?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: Pick<SignUpProps, "params">): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return createMetadata(dictionary.apps.app.pages.signUp.meta);
};

export default async function SignUp({ params, searchParams }: SignUpProps) {
    // Read first: it is what keeps the build from calling the API and freezing the mode.
    const { redirect: rawRedirect } = await searchParams;
    const redirect = typeof rawRedirect === "string" ? rawRedirect : null;
    const { mode, waitlist } = await readSignUpAccess();
    const locale = resolveLocale((await params).locale);

    const landing = waitlist ? siteHomeUrl(locale) : null;
    const waitlistHref = landing ? `${landing}#waitlist` : null;

    if (mode === "closed") {
        const dictionary = await getTranslations(locale);
        return (
            <SignUpClosed
                copy={dictionary.apps.app.pages.signUp.access}
                locale={locale}
                redirect={redirect}
                waitlistHref={waitlistHref}
            />
        );
    }

    return (
        <SignUpFormClient
            inviteOnly={mode === "invite"}
            redirect={redirect}
            waitlistHref={mode === "invite" ? waitlistHref : null}
        />
    );
}

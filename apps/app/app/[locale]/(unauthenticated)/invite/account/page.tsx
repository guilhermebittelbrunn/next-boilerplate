import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { createMetadata } from "@repo/seo/metadata";
import type { Metadata } from "next";
import { getAppSessionUser } from "@/lib/server/authSession";
import { UserInvitationAcceptance } from "./components/UserInvitationAcceptance";

type LocaleParams = {
    readonly params: Promise<{ locale: string }>;
};

type AcceptUserInvitationPageProps = {
    readonly searchParams: Promise<{ token?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: LocaleParams): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return createMetadata(dictionary.apps.app.pages.userInvitation.meta);
};

export default async function AcceptUserInvitationPage({
    searchParams,
}: AcceptUserInvitationPageProps) {
    const [{ token }, sessionUser] = await Promise.all([
        searchParams,
        getAppSessionUser(),
    ]);
    const signedInEmail =
        typeof sessionUser?.email === "string" ? sessionUser.email : null;

    return (
        <UserInvitationAcceptance
            signedInEmail={signedInEmail}
            token={typeof token === "string" && token !== "" ? token : null}
        />
    );
}

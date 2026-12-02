import {
    LAST_SIGN_IN_METHOD_COOKIE,
    parseLastSignInMethod,
} from "@repo/auth/last-sign-in-method";
import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { createMetadata } from "@repo/seo/metadata";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SignInForm } from "./components/SignInForm";

type SignInProps = {
    readonly params: Promise<{ locale: string }>;
    readonly searchParams: Promise<{ redirect?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: Pick<SignInProps, "params">): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return createMetadata(dictionary.apps.app.pages.signIn.meta);
};

export default async function SignIn({ searchParams }: SignInProps) {
    const { redirect } = await searchParams;
    const cookieStore = await cookies();
    const lastSignInMethod = parseLastSignInMethod(
        cookieStore.get(LAST_SIGN_IN_METHOD_COOKIE)?.value
    );

    return (
        <SignInForm
            lastSignInMethod={lastSignInMethod}
            redirect={typeof redirect === "string" ? redirect : null}
        />
    );
}

import {
    LAST_SIGN_IN_METHOD_COOKIE,
    parseLastSignInMethod,
} from "@repo/auth/last-sign-in-method";
import { getDictionary } from "@repo/internationalization/server";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { SignInForm } from "./components/sign-in-form";

export const generateMetadata = async (): Promise<Metadata> => {
    const { dictionary, locale } = await getDictionary();
    return buildLocaleMetadata({
        meta: dictionary.apps.web.pages.signIn.meta,
        locale,
        path: "/sign-in",
        indexable: false,
    });
};

export default async function SignIn() {
    const cookieStore = await cookies();
    const lastSignInMethod = parseLastSignInMethod(
        cookieStore.get(LAST_SIGN_IN_METHOD_COOKIE)?.value
    );

    return <SignInForm lastSignInMethod={lastSignInMethod} />;
}

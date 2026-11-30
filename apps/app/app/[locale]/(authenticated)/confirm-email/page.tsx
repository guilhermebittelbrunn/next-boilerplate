import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { createMetadata } from "@repo/seo/metadata";
import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { getAppSessionUser } from "@/lib/server/authSession";
import {
    maskEmail,
    resolveConfirmEmailDestination,
} from "@/shared/lib/emailVerification";
import { queryKeys } from "@/shared/lib/queryKeys";
import { ConfirmEmailClient } from "./(components)/ConfirmEmailClient";
import { ConfirmEmailDataRights } from "./(components)/ConfirmEmailDataRights";

type ConfirmEmailPageProps = {
    readonly params: Promise<{ locale: string }>;
    readonly searchParams: Promise<{ redirect?: string | string[] }>;
};

export const generateMetadata = async ({
    params,
}: ConfirmEmailPageProps): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return createMetadata(
        dictionary.apps.app.pages.emailVerification.code.meta
    );
};

/**
 * No impersonation case here: `/auth/me` resolves the actor, and an admin never has to
 * confirm an address by code, so one is sent on before anything is read.
 */
export default async function ConfirmEmailPage({
    params,
    searchParams,
}: ConfirmEmailPageProps) {
    const [{ locale }, { redirect: rawRedirect }] = await Promise.all([
        params,
        searchParams,
    ]);
    const destination = resolveConfirmEmailDestination(
        typeof rawRedirect === "string" ? rawRedirect : null,
        locale
    );

    const sessionUser = await getAppSessionUser();
    if (!(sessionUser?.emailVerificationRequired && sessionUser.email)) {
        redirect(destination);
    }

    const queryClient = new QueryClient();
    const client = await getServerApiClient();
    if (client) {
        await queryClient
            .prefetchQuery({
                queryKey: queryKeys.emailVerification.codeStatus(),
                queryFn: () => client.authApi.emailVerificationCodeStatus(),
            })
            .catch(() => null);
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <ConfirmEmailClient
                dataRights={<ConfirmEmailDataRights />}
                destination={destination}
                maskedEmail={maskEmail(sessionUser.email)}
            />
        </HydrationBoundary>
    );
}

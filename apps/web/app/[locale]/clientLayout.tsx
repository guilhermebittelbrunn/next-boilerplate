"use client";

import useAuth from "@repo/auth/provider";
import { AuthProviderWithAlerts } from "@repo/design-system/providers/auth";
import { type ReactNode, useEffect } from "react";
import { env } from "@/env";
import { apiClient } from "@/shared/lib/client";
import { resolvePanelHomeHref } from "@/shared/lib/pricingCta";
import { readWebSignupOrigin } from "@/shared/lib/signupOrigin";

type ClientLayoutProps = {
    children: ReactNode;
};

function AuthorizationHeaderSync({ children }: ClientLayoutProps) {
    const { accessToken } = useAuth();

    useEffect(() => {
        if (accessToken) {
            apiClient.setAuthorizationHeader(accessToken);
            return;
        }
        apiClient.removeHeader("Authorization");
    }, [accessToken]);

    return <div>{children}</div>;
}

/**
 * The Firebase session only exists in the sign-in and sign-up segments, so the rest of the
 * landing ships without it. A signed-in visitor is sent to the panel when there is one.
 */
export default function ClientLayout({ children }: ClientLayoutProps) {
    const resolvePanelHome = ({ locale }: { locale: string }) =>
        Promise.resolve(
            resolvePanelHomeHref({ appUrl: env.NEXT_PUBLIC_APP_URL, locale })
        );

    // A social sign-up creates no profile on its own: this call does, with the origin.
    const registerNewAccount = ({
        idToken,
        locale,
    }: {
        idToken: string;
        locale: string;
    }) =>
        apiClient.authApi.signInWithProvider({
            idToken,
            locale,
            signupOrigin: readWebSignupOrigin(),
        });

    return (
        <AuthProviderWithAlerts
            onNewAccount={registerNewAccount}
            postLoginNavigation={
                env.NEXT_PUBLIC_APP_URL ? "full-page" : "client"
            }
            postLoginOrigin={env.NEXT_PUBLIC_APP_URL}
            resolveDefaultPostLoginPath={resolvePanelHome}
        >
            <AuthorizationHeaderSync>{children}</AuthorizationHeaderSync>
        </AuthProviderWithAlerts>
    );
}

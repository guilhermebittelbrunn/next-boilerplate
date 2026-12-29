"use client";

import { AuthProvider, type AuthProviderProps } from "@repo/auth/provider";
import { getDictionary } from "@repo/internationalization/client";
import { handleClientError } from "@repo/shared/utils";
import type { ReactNode } from "react";
import { useAlert } from "../hooks/useAlert";

export type AuthProviderWithAlertsProps = {
    children: ReactNode;
    resolveDefaultPostLoginPath?: AuthProviderProps["resolveDefaultPostLoginPath"];
    postLoginNavigation?: AuthProviderProps["postLoginNavigation"];
    postLoginOrigin?: AuthProviderProps["postLoginOrigin"];
    secondFactorPath?: AuthProviderProps["secondFactorPath"];
    onNewAccount?: AuthProviderProps["onNewAccount"];
    /** Where "home" is for this front-end; defaults to the locale root. */
    homePath?: (locale: string) => string;
};

export function AuthProviderWithAlerts({
    children,
    resolveDefaultPostLoginPath,
    postLoginNavigation,
    postLoginOrigin,
    secondFactorPath,
    onNewAccount,
    homePath,
}: AuthProviderWithAlertsProps) {
    const { errorAlert } = useAlert();
    const getRedirectPath = () => {
        const { locale } = getDictionary();
        return homePath ? homePath(locale) : `/${locale}`;
    };
    return (
        <AuthProvider
            getRedirectPath={getRedirectPath}
            onError={(error) => errorAlert(handleClientError(error))}
            onNewAccount={onNewAccount}
            postLoginNavigation={postLoginNavigation}
            postLoginOrigin={postLoginOrigin}
            resolveDefaultPostLoginPath={resolveDefaultPostLoginPath}
            secondFactorPath={secondFactorPath}
        >
            {children}
        </AuthProvider>
    );
}

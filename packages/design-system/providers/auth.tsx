"use client";

import { AuthProvider, type AuthProviderProps } from "@repo/auth/provider";
import { getDictionary } from "@repo/internationalization/client";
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
    const alerts = useAlert();
    const getRedirectPath = () => {
        const { locale } = getDictionary();
        return homePath ? homePath(locale) : `/${locale}`;
    };
    return (
        <AuthProvider
            alerts={alerts}
            getRedirectPath={getRedirectPath}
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

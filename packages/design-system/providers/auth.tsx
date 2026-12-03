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
    secondFactorPath?: AuthProviderProps["secondFactorPath"];
};

export function AuthProviderWithAlerts({
    children,
    resolveDefaultPostLoginPath,
    postLoginNavigation,
    secondFactorPath,
}: AuthProviderWithAlertsProps) {
    const { errorAlert } = useAlert();
    const getRedirectPath = () => `/${getDictionary().locale}`;
    return (
        <AuthProvider
            getRedirectPath={getRedirectPath}
            onError={(error) => errorAlert(handleClientError(error))}
            postLoginNavigation={postLoginNavigation}
            resolveDefaultPostLoginPath={resolveDefaultPostLoginPath}
            secondFactorPath={secondFactorPath}
        >
            {children}
        </AuthProvider>
    );
}

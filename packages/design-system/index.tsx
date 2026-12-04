"use client";

import type { ComponentProps } from "react";
import {
    AuthProviderWithAlerts,
    type AuthProviderWithAlertsProps,
} from "./providers/auth";
import { DesignSystemBaseProvider } from "./providers/base";
import type { ThemeProvider } from "./providers/theme";

type DesignSystemProviderProperties = ComponentProps<typeof ThemeProvider> &
    Omit<AuthProviderWithAlertsProps, "children">;

export const DesignSystemProvider = ({
    children,
    resolveDefaultPostLoginPath,
    postLoginNavigation,
    secondFactorPath,
    ...properties
}: DesignSystemProviderProperties) => (
    <DesignSystemBaseProvider {...properties}>
        <AuthProviderWithAlerts
            postLoginNavigation={postLoginNavigation}
            resolveDefaultPostLoginPath={resolveDefaultPostLoginPath}
            secondFactorPath={secondFactorPath}
        >
            {children}
        </AuthProviderWithAlerts>
    </DesignSystemBaseProvider>
);

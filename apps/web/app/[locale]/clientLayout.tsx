"use client";

import useAuth from "@repo/auth/provider";
import { useEffect } from "react";
import { apiClient } from "@/shared/lib/client";

type ClientLayoutProps = {
    children: React.ReactNode;
};

export default function ClientLayout({ children }: ClientLayoutProps) {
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

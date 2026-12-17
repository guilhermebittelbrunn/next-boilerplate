import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const captured = vi.hoisted(() => ({
    getRedirectPath: undefined as (() => string) | undefined,
}));

vi.mock("@repo/auth/provider", () => ({
    AuthProvider: ({
        children,
        getRedirectPath,
    }: {
        children: ReactNode;
        getRedirectPath?: () => string;
    }) => {
        captured.getRedirectPath = getRedirectPath;
        return children;
    },
}));

vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({ locale: "es" }),
}));

vi.mock("../hooks/useAlert", () => ({
    useAlert: () => ({ errorAlert: vi.fn() }),
}));

const { AuthProviderWithAlerts } = await import("../providers/auth");

afterEach(() => {
    cleanup();
    captured.getRedirectPath = undefined;
});

describe("AuthProviderWithAlerts homePath", () => {
    it("falls back to the locale root when the front-end passes no home", () => {
        render(<AuthProviderWithAlerts>child</AuthProviderWithAlerts>);

        expect(captured.getRedirectPath?.()).toBe("/es");
    });

    it("uses the home the front-end passes, as post-login fallback and sign-out target", () => {
        render(
            <AuthProviderWithAlerts
                homePath={(locale) => `/${locale}/dashboard`}
            >
                child
            </AuthProviderWithAlerts>
        );

        expect(captured.getRedirectPath?.()).toBe("/es/dashboard");
    });
});

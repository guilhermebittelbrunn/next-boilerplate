// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type ProviderProps = {
    children: ReactNode;
    postLoginNavigation?: "client" | "full-page";
    postLoginOrigin?: string;
    resolveDefaultPostLoginPath?: (args: {
        idToken: string;
        locale: string;
    }) => Promise<string | null>;
};

const { envMock, providerProps } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_APP_URL: undefined as string | undefined },
    providerProps: { current: null as ProviderProps | null },
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ accessToken: null }),
}));

vi.mock("@repo/design-system/providers/auth", () => ({
    AuthProviderWithAlerts: (props: ProviderProps) => {
        providerProps.current = props;
        return props.children;
    },
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { removeHeader: vi.fn(), setAuthorizationHeader: vi.fn() },
}));

const { default: ClientLayout } = await import("@/app/[locale]/clientLayout");

function renderedProviderProps(): ProviderProps {
    render(
        <ClientLayout>
            <p>sign-in</p>
        </ClientLayout>
    );
    if (!providerProps.current) {
        throw new Error("the auth provider was not mounted");
    }
    return providerProps.current;
}

beforeEach(() => {
    envMock.NEXT_PUBLIC_APP_URL = undefined;
    providerProps.current = null;
});

afterEach(() => {
    cleanup();
});

describe("ClientLayout post-login destination", () => {
    it("loads the panel home as a new document when the panel is configured", async () => {
        envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com/";

        const props = renderedProviderProps();

        expect(props.postLoginNavigation).toBe("full-page");
        expect(props.postLoginOrigin).toBe("https://app.example.com/");
        await expect(
            props.resolveDefaultPostLoginPath?.({ idToken: "t", locale: "es" })
        ).resolves.toBe("https://app.example.com/es");
    });

    it("keeps client navigation and the provider fallback without a panel", async () => {
        const props = renderedProviderProps();

        expect(props.postLoginNavigation).toBe("client");
        expect(props.postLoginOrigin).toBeUndefined();
        await expect(
            props.resolveDefaultPostLoginPath?.({ idToken: "t", locale: "en" })
        ).resolves.toBeNull();
    });
});

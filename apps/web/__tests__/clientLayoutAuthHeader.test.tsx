// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authState, removeHeaderMock, setAuthorizationHeaderMock } = vi.hoisted(
    () => ({
        authState: { accessToken: null as string | null },
        removeHeaderMock: vi.fn(),
        setAuthorizationHeaderMock: vi.fn(),
    })
);

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ accessToken: authState.accessToken }),
}));

vi.mock("@repo/design-system/providers/auth", () => ({
    AuthProviderWithAlerts: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        removeHeader: (...args: unknown[]) => removeHeaderMock(...args),
        setAuthorizationHeader: (...args: unknown[]) =>
            setAuthorizationHeaderMock(...args),
    },
}));

const { default: ClientLayout } = await import("@/app/[locale]/clientLayout");

function tree() {
    return (
        <ClientLayout>
            <p>landing</p>
        </ClientLayout>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    authState.accessToken = null;
});

afterEach(() => {
    cleanup();
});

describe("ClientLayout keeps the Authorization header in step with the session", () => {
    it("writes the token the provider holds", () => {
        authState.accessToken = "id-token";

        render(tree());

        expect(setAuthorizationHeaderMock).toHaveBeenCalledWith("id-token");
        expect(removeHeaderMock).not.toHaveBeenCalled();
    });

    it("removes the header once the session is refused or ended", () => {
        authState.accessToken = "id-token";
        const { rerender } = render(tree());

        authState.accessToken = null;
        rerender(tree());

        expect(removeHeaderMock).toHaveBeenCalledWith("Authorization");
    });

    it("writes the renewed token when the provider's token changes", () => {
        authState.accessToken = "id-token";
        const { rerender } = render(tree());

        authState.accessToken = "renewed-id-token";
        rerender(tree());

        expect(setAuthorizationHeaderMock).toHaveBeenLastCalledWith(
            "renewed-id-token"
        );
        expect(setAuthorizationHeaderMock).toHaveBeenCalledTimes(2);
    });
});

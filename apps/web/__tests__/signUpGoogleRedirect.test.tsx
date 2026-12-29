// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authState, pushMock } = vi.hoisted(() => ({
    authState: { user: null as unknown, pending: false },
    pushMock: vi.fn(),
}));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => vi.fn(),
}));
vi.mock("@repo/auth/client", () => ({ isNewAccount: () => false }));
vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: false,
        user: authState.user,
        signIn: { isPending: false, mutate: vi.fn() },
        signInWithGoogle: {
            isPending: authState.pending,
            mutateAsync: () => new Promise(() => null),
        },
    }),
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: vi.fn() }),
}));
vi.mock("@/shared/lib/client", () => ({ apiClient: { authApi: {} } }));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "en" }),
    usePathname: () => "/en/sign-up",
    useRouter: () => ({ push: pushMock }),
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { SignUpFormClient } = await import(
    "@/app/[locale]/sign-up/components/sign-up-form-client"
);

const copy = globalTranslations.en.apps.web.pages.signUp;

const tree = () => (
    <QueryClientProvider client={new QueryClient()}>
        <LocaleProvider>
            <SignUpFormClient available />
        </LocaleProvider>
    </QueryClientProvider>
);

beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.pending = false;
});
afterEach(cleanup);

describe("web sign-up redirect", () => {
    it("leaves the navigation to the provider for a Google sign-in started here", () => {
        const view = render(tree());
        fireEvent.click(
            screen.getByRole("button", { name: copy.googleSignIn })
        );
        authState.user = { uid: "u1" };
        view.rerender(tree());

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("keeps the form on screen, disabled, while that sign-in is pending", () => {
        const view = render(tree());
        const google = () =>
            screen.getByRole("button", { name: copy.googleSignIn });
        fireEvent.click(google());
        authState.pending = true;
        authState.user = { uid: "u1" };
        view.rerender(tree());

        expect(google().hasAttribute("disabled")).toBe(true);
    });

    it("still sends home a visitor who arrives signed in", () => {
        authState.user = { uid: "u1" };
        render(tree());

        expect(pushMock).toHaveBeenCalledWith("/en");
    });
});

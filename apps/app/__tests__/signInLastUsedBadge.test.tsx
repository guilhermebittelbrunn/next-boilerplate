import type { SignInMethod } from "@repo/auth/last-sign-in-method";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { availabilityMock, signInProvidersMock } = vi.hoisted(() => ({
    availabilityMock: vi.fn(),
    signInProvidersMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: false,
        signIn: { isPending: false, mutate: vi.fn() },
        user: null,
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: vi.fn(),
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        setAuthorizationHeader: vi.fn(),
        authApi: {
            emailLinkSignInAvailability: () => availabilityMock(),
            signInProviders: () => signInProvidersMock(),
        },
    },
}));

vi.mock("@/shared/lib/socialSignInApi", () => ({
    signInWithProviderViaApi: vi.fn(),
}));

vi.mock("@/shared/lib/postLoginNavigation", () => ({
    resolveAppPostLoginPath: vi.fn(),
}));

const { SignInForm } = await import(
    "@/app/[locale]/(unauthenticated)/sign-in/components/SignInForm"
);

const dictionary = globalTranslations["pt-br"];
const signInCopy = dictionary.apps.app.pages.signIn;
const LAST_USED = dictionary.packages.auth.lastUsedSignInMethod;
const SLOW_MACHINE_WAIT = { timeout: 10_000 };

function renderSignIn(lastSignInMethod: SignInMethod | null) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <SignInForm lastSignInMethod={lastSignInMethod} />
        </QueryClientProvider>
    );
}

async function waitForEveryEntry() {
    await screen.findByRole(
        "button",
        { name: new RegExp(signInCopy.microsoftSignIn) },
        SLOW_MACHINE_WAIT
    );
    await screen.findByRole(
        "link",
        { name: new RegExp(signInCopy.emailLink) },
        SLOW_MACHINE_WAIT
    );
}

const marked = () =>
    [...screen.getAllByRole("button"), ...screen.getAllByRole("link")].filter(
        (element) => element.textContent?.includes(LAST_USED)
    );

beforeEach(() => {
    availabilityMock.mockReset();
    availabilityMock.mockResolvedValue({ enabled: true });
    signInProvidersMock.mockReset();
    signInProvidersMock.mockResolvedValue({
        providers: ["google.com", "github.com", "microsoft.com"],
    });
});

afterEach(cleanup);

describe("selo do último método no login da app", () => {
    it("marca só o botão do GitHub, com o selo no nome acessível", async () => {
        renderSignIn("github.com");
        await waitForEveryEntry();

        expect(
            screen.getByRole("button", {
                name: `${signInCopy.githubSignIn} ${LAST_USED}`,
            })
        ).toBeTruthy();
        expect(marked()).toHaveLength(1);
    });

    it("password marca o botão de entrar", async () => {
        renderSignIn("password");
        await waitForEveryEntry();

        expect(
            screen.getByRole("button", {
                name: `${signInCopy.form.submit} ${LAST_USED}`,
            })
        ).toBeTruthy();
        expect(marked()).toHaveLength(1);
    });

    it("emailLink marca a entrada do link por e-mail", async () => {
        renderSignIn("emailLink");
        await waitForEveryEntry();

        expect(
            screen.getByRole("link", {
                name: `${signInCopy.emailLink} ${LAST_USED}`,
            })
        ).toBeTruthy();
        expect(marked()).toHaveLength(1);
    });

    it("sem método gravado, nenhum selo", async () => {
        renderSignIn(null);
        await waitForEveryEntry();

        expect(marked()).toHaveLength(0);
    });

    it("provedor desligado não mostra selo em lugar nenhum", async () => {
        signInProvidersMock.mockResolvedValue({ providers: ["google.com"] });
        renderSignIn("github.com");
        await screen.findByRole(
            "link",
            { name: new RegExp(signInCopy.emailLink) },
            SLOW_MACHINE_WAIT
        );

        expect(
            screen.queryByRole("button", {
                name: new RegExp(signInCopy.githubSignIn),
            })
        ).toBeNull();
        expect(marked()).toHaveLength(0);
    });
});

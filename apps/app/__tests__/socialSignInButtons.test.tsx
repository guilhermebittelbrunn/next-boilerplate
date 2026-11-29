import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signInProvidersMock } = vi.hoisted(() => ({
    signInProvidersMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            signInProviders: (...args: unknown[]) =>
                signInProvidersMock(...args),
        },
    },
}));

const { SocialSignInButtons } = await import(
    "@/app/[locale]/(unauthenticated)/components/SocialSignInButtons"
);

const SETTLE_DELAY_MS = 20;
const EVERY_PROVIDER = 3;
const GOOGLE_AND_ONE_MORE = 2;

function labelsIn(locale: "pt-br" | "en" | "es") {
    const signInCopy = globalTranslations[locale].apps.app.pages.signIn;
    return {
        "google.com": signInCopy.googleSignIn,
        "github.com": signInCopy.githubSignIn,
        "microsoft.com": signInCopy.microsoftSignIn,
    } as const;
}

const LABELS = labelsIn("pt-br");

function renderButtons(
    props: Partial<Parameters<typeof SocialSignInButtons>[0]> = {}
) {
    const onSelect = vi.fn();
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <SocialSignInButtons
                disabled={false}
                labels={LABELS}
                onSelect={onSelect}
                pendingProvider={null}
                {...props}
            />
        </QueryClientProvider>
    );
    return { onSelect };
}

const settle = () =>
    new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS));

const buttonNames = () =>
    screen.getAllByRole("button").map((button) => button.textContent);

beforeEach(() => {
    signInProvidersMock.mockReset();
});

afterEach(cleanup);

describe("SocialSignInButtons", () => {
    it("mostra só o Google enquanto a disponibilidade carrega", () => {
        signInProvidersMock.mockReturnValue(new Promise(() => null));
        renderButtons();

        expect(buttonNames()).toEqual([LABELS["google.com"]]);
    });

    it("mostra só o Google quando a consulta falha", async () => {
        signInProvidersMock.mockRejectedValue(new Error("network"));
        renderButtons();

        await waitFor(() => expect(signInProvidersMock).toHaveBeenCalled());
        await settle();
        expect(buttonNames()).toEqual([LABELS["google.com"]]);
    });

    it("mostra só o Google com a API respondendo o modo degradado", async () => {
        signInProvidersMock.mockResolvedValue({ providers: ["google.com"] });
        renderButtons();

        await settle();
        expect(buttonNames()).toEqual([LABELS["google.com"]]);
    });

    it("mostra os três na ordem Google, GitHub, Microsoft", async () => {
        signInProvidersMock.mockResolvedValue({
            providers: ["microsoft.com", "github.com", "google.com"],
        });
        renderButtons();

        await waitFor(() => expect(buttonNames()).toHaveLength(EVERY_PROVIDER));
        expect(buttonNames()).toEqual([
            LABELS["google.com"],
            LABELS["github.com"],
            LABELS["microsoft.com"],
        ]);
    });

    it("descarta um id que a app não sabe abrir e mantém o Google mesmo ausente da resposta", async () => {
        signInProvidersMock.mockResolvedValue({
            providers: ["apple.com", "github.com"],
        });
        renderButtons();

        await waitFor(() =>
            expect(buttonNames()).toHaveLength(GOOGLE_AND_ONE_MORE)
        );
        expect(buttonNames()).toEqual([
            LABELS["google.com"],
            LABELS["github.com"],
        ]);
    });

    it("avisa o provedor clicado", async () => {
        signInProvidersMock.mockResolvedValue({
            providers: ["google.com", "github.com"],
        });
        const { onSelect } = renderButtons();

        fireEvent.click(
            await screen.findByRole("button", { name: LABELS["github.com"] })
        );

        expect(onSelect).toHaveBeenCalledWith("github.com");
    });

    it("mostra o carregamento só no botão do provedor pendente e desabilita todos", async () => {
        signInProvidersMock.mockResolvedValue({
            providers: ["google.com", "github.com", "microsoft.com"],
        });
        const { onSelect } = renderButtons({
            disabled: true,
            pendingProvider: "github.com",
        });

        await waitFor(() => expect(buttonNames()).toHaveLength(EVERY_PROVIDER));
        const buttons = screen.getAllByRole("button") as HTMLButtonElement[];
        expect(buttons.map((button) => button.disabled)).toEqual([
            true,
            true,
            true,
        ]);
        expect(
            buttons.map((button) => button.getAttribute("aria-busy"))
        ).toEqual([null, "true", null]);
        fireEvent.click(buttons[0] as HTMLButtonElement);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it.each(["pt-br", "en", "es"] as const)(
        "usa os rótulos de %s",
        async (locale) => {
            signInProvidersMock.mockResolvedValue({
                providers: ["google.com", "github.com", "microsoft.com"],
            });
            const labels = labelsIn(locale);
            renderButtons({ labels });

            await waitFor(() =>
                expect(buttonNames()).toHaveLength(EVERY_PROVIDER)
            );
            expect(buttonNames()).toEqual([
                labels["google.com"],
                labels["github.com"],
                labels["microsoft.com"],
            ]);
        }
    );
});

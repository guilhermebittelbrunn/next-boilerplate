// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, errorAlertMock } = vi.hoisted(() => ({
    envMock: {
        NEXT_PUBLIC_APP_URL: undefined as string | undefined,
        NEXT_PUBLIC_DOCS_URL: undefined as string | undefined,
    },
    errorAlertMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => {
    throw new Error("the landing header must not load the Firebase provider");
});

vi.mock("next-themes", () => ({ useTheme: () => ({ setTheme: vi.fn() }) }));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br",
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        ...props
    }: {
        children: ReactNode;
        [prop: string]: unknown;
    }) => <a {...props}>{children}</a>,
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { Header } = await import("@/app/[locale]/components/header");
const { MAIN_CONTENT_ID } = await import("@/shared/lib/layout");

const headerCopy = globalTranslations["pt-br"].components.header;
const sessionCopy = headerCopy.session;
const APP_URL = "https://app.example.com";
const STATUS_FORBIDDEN = 403;

const ANA = {
    displayName: "Ana Souza",
    email: "ana@example.com",
    avatarUrl: null,
    kind: "common",
};

type FetchCall = [string, RequestInit | undefined];

const fetchMock = vi.fn<(...args: FetchCall) => Promise<Response>>();

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

function answerSession(summary: unknown) {
    fetchMock.mockImplementation((_url, init) =>
        Promise.resolve(
            init?.method === "DELETE"
                ? jsonResponse({ ok: true })
                : jsonResponse({ data: summary })
        )
    );
}

function renderHeader() {
    render(
        <LocaleProvider>
            <Header />
            <main id={MAIN_CONTENT_ID} tabIndex={-1} />
        </LocaleProvider>
    );
}

const avatarTrigger = () =>
    screen.findByRole("button", {
        name: `${sessionCopy.menuLabel}: Ana Souza`,
    });

async function openAccountMenu() {
    fireEvent.pointerDown(await avatarTrigger(), {
        button: 0,
        ctrlKey: false,
    });
    return await screen.findByRole("menu");
}

const deleteCalls = () =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE");

const guestSignIn = () =>
    screen.getByText(headerCopy.signIn, { selector: "a" });

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    errorAlertMock.mockReset();
    envMock.NEXT_PUBLIC_APP_URL = APP_URL;
    globalThis.ResizeObserver ??= class {
        observe() {
            return;
        }
        unobserve() {
            return;
        }
        disconnect() {
            return;
        }
    };
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("cabeçalho da landing com sessão", () => {
    it("não lê a sessão durante a montagem; lê depois, por GET na mesma origem", async () => {
        answerSession(null);

        renderHeader();

        expect(fetchMock).not.toHaveBeenCalled();
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0] as FetchCall;
        expect(url).toBe("/api/auth/session");
        expect(init).toMatchObject({
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
        });
    });

    it.each([
        ["visitante", () => Promise.resolve(jsonResponse({ data: null }))],
        [
            "403",
            () =>
                Promise.resolve(
                    jsonResponse(
                        { error: { code: "AUTH_FORBIDDEN_ORIGIN" } },
                        STATUS_FORBIDDEN
                    )
                ),
        ],
        ["rede caída", () => Promise.reject(new TypeError("offline"))],
    ])("%s mantém o cabeçalho de visitante", async (_label, answer) => {
        fetchMock.mockImplementation(answer);

        renderHeader();

        await waitFor(() => expect(fetchMock).toHaveBeenCalled());
        expect(guestSignIn().closest("[inert]")).toBeNull();
        expect(
            screen.queryByRole("button", {
                name: new RegExp(sessionCopy.menuLabel),
            })
        ).toBeNull();
    });

    it("logado no single: avatar com o nome, Minha área relativa e visitante inerte", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        answerSession(ANA);

        renderHeader();

        await avatarTrigger();
        const area = screen.getByRole("link", { name: sessionCopy.myArea });
        expect(area.getAttribute("href")).toBe("/pt-br/dashboard");
        expect(area.getAttribute("target")).toBeNull();
        const guest = guestSignIn().closest("[inert]");
        expect(guest?.getAttribute("aria-hidden")).toBe("true");
    });

    it("logado no split: Ir para o painel no próprio painel, sem aba nova", async () => {
        answerSession(ANA);

        renderHeader();

        await avatarTrigger();
        const area = screen.getByRole("link", { name: sessionCopy.goToPanel });
        expect(area.getAttribute("href")).toBe(`${APP_URL}/pt-br`);
        expect(area.getAttribute("target")).toBeNull();
    });

    it("admin vê Área admin e as configurações da conta do admin", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        answerSession({ ...ANA, kind: "admin" });

        renderHeader();

        const menu = await openAccountMenu();
        const items = Array.from(menu.querySelectorAll("a")).map((link) => [
            link.textContent,
            link.getAttribute("href"),
        ]);
        expect(items).toEqual([
            [sessionCopy.adminArea, "/pt-br/admin"],
            [sessionCopy.accountSettings, "/pt-br/admin/account"],
        ]);
    });

    it("o menu mostra nome e e-mail e, sem nome, as iniciais do e-mail", async () => {
        answerSession({ ...ANA, displayName: null });

        renderHeader();

        const trigger = await screen.findByRole("button", {
            name: `${sessionCopy.menuLabel}: ana@example.com`,
        });
        expect(trigger.textContent).toBe("an");
    });

    it("Sair encerra a sessão, volta ao visitante e leva o foco a Entrar", async () => {
        answerSession(ANA);
        renderHeader();
        await openAccountMenu();

        fireEvent.click(
            screen.getByRole("menuitem", { name: sessionCopy.signOut })
        );

        await waitFor(() =>
            expect(guestSignIn().closest("[inert]")).toBeNull()
        );
        expect(deleteCalls()).toHaveLength(1);
        expect(deleteCalls()[0]?.[0]).toBe("/api/auth/session");
        await waitFor(() => expect(document.activeElement).toBe(guestSignIn()));
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("duplo clique em Sair faz um DELETE só", async () => {
        let finishDelete: ((response: Response) => void) | undefined;
        fetchMock.mockImplementation((_url, init) =>
            init?.method === "DELETE"
                ? new Promise((resolve) => {
                      finishDelete = resolve;
                  })
                : Promise.resolve(jsonResponse({ data: ANA }))
        );
        renderHeader();
        await openAccountMenu();
        const signOut = screen.getByRole("menuitem", {
            name: sessionCopy.signOut,
        });

        fireEvent.click(signOut);
        fireEvent.click(signOut);
        finishDelete?.(jsonResponse({ ok: true }));

        await waitFor(() =>
            expect(guestSignIn().closest("[inert]")).toBeNull()
        );
        expect(deleteCalls()).toHaveLength(1);
    });

    it("falha no DELETE mantém logado e mostra o erro traduzido", async () => {
        fetchMock.mockImplementation((_url, init) =>
            Promise.resolve(
                init?.method === "DELETE"
                    ? jsonResponse({}, STATUS_FORBIDDEN)
                    : jsonResponse({ data: ANA })
            )
        );
        renderHeader();
        await openAccountMenu();

        fireEvent.click(
            screen.getByRole("menuitem", { name: sessionCopy.signOut })
        );

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                sessionCopy.signOutFailed
            )
        );
        expect(guestSignIn().closest("[inert]")).not.toBeNull();
        expect(
            screen
                .getByRole("menuitem", { name: sessionCopy.signOut })
                .getAttribute("data-disabled")
        ).toBeNull();
    });
});

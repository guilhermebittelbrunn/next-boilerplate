import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

const TAB_LABELS = {
    profile: "Perfil",
    security: "Segurança",
    preferences: "Preferências",
    billing: "Cobrança",
    privacy: "Privacidade",
};

const SECTION_DESCRIPTIONS = {
    profile: "Descrição do perfil",
    security: "Descrição da segurança",
    preferences: "Descrição das preferências",
    billing: "Descrição da cobrança",
    privacy: "Descrição da privacidade",
};

const SECTION_NAV_LABEL = "Seções da conta";
const ADMIN_SECURITY_DESCRIPTION = "A senha do painel do admin";

/** profile, security, preferences, billing e privacy. */
const ACCOUNT_TAB_COUNT = 5;
/** O modo simple não cobra assinatura, então a seção billing sai. */
const SIMPLE_MODE_TAB_COUNT = 4;

const { searchParamsMock, panelPropsMock, unsavedChangesMock } = vi.hoisted(
    () => ({
        searchParamsMock: vi.fn(() => new URLSearchParams("")),
        panelPropsMock: vi.fn(),
        unsavedChangesMock: vi.fn(
            (): {
                isBlocking: boolean;
                requestNavigation: (href: string) => void;
            } | null => null
        ),
    })
);

vi.mock("@/shared/providers/UnsavedChangesProvider", () => ({
    useUnsavedChangesContext: () => unsavedChangesMock(),
}));

vi.mock("next/navigation", () => ({
    usePathname: () => "/pt-br/account",
    useSearchParams: () => searchParamsMock(),
}));

vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({
        dictionary: {
            apps: {
                app: {
                    pages: {
                        common: {
                            account: {
                                tabs: TAB_LABELS,
                                sections: SECTION_DESCRIPTIONS,
                                sectionNav: { label: SECTION_NAV_LABEL },
                            },
                        },
                        admin: {
                            account: {
                                sections: {
                                    security: ADMIN_SECURITY_DESCRIPTION,
                                },
                            },
                        },
                    },
                },
            },
        },
        locale: "pt-br",
    }),
}));

vi.mock("@/shared/components/ui/ImpersonationReadOnlyNotice", () => ({
    ImpersonationReadOnlyNotice: () => null,
}));

const stub = (label: string) => (props: Record<string, unknown>) => {
    panelPropsMock(label, props);
    return <div>{`${label}-panel`}</div>;
};

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm",
    () => ({ AccountProfileForm: stub("profile") })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm",
    () => ({ AccountSecurityForm: stub("security") })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm",
    () => ({ AccountPreferencesForm: stub("preferences") })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel",
    () => ({ AccountBillingPanel: stub("billing") })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPrivacyPanel",
    () => ({ AccountPrivacyPanel: stub("privacy") })
);

async function loadAccountTabs() {
    vi.resetModules();
    const freshModule = await import(
        "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountTabs"
    );
    return freshModule.AccountTabs;
}

const useUrl = (query: string) => {
    searchParamsMock.mockImplementation(() => new URLSearchParams(query));
};

let replaceStateSpy: MockInstance<History["replaceState"]>;

beforeEach(() => {
    replaceStateSpy = vi.spyOn(window.history, "replaceState");
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    replaceStateSpy.mockRestore();
    useUrl("");
    panelPropsMock.mockReset();
    unsavedChangesMock.mockReset();
    unsavedChangesMock.mockReturnValue(null);
});

const selectedTab = () =>
    screen
        .getAllByRole("tab")
        .find((tab) => tab.getAttribute("aria-selected") === "true");

const lastReplacedUrl = () => {
    const call = replaceStateSpy.mock.calls.at(-1);
    return call ? String(call[2]) : null;
};

describe("AccountTabs — navegação vertical", () => {
    it("expõe uma lista vertical com as cinco seções e um select com as mesmas opções", async () => {
        useUrl("tab=profile");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        const tablist = screen.getByRole("tablist", {
            name: SECTION_NAV_LABEL,
        });
        expect(tablist.getAttribute("aria-orientation")).toBe("vertical");
        expect(screen.getAllByRole("tab")).toHaveLength(ACCOUNT_TAB_COUNT);

        const select = screen.getByRole("combobox", {
            name: SECTION_NAV_LABEL,
        });
        const options = Array.from(
            select.querySelectorAll("option"),
            (option) => option.textContent
        );
        expect(options).toEqual(Object.values(TAB_LABELS));
    });

    it("abre a seção com um h2 com o rótulo dela e a descrição", async () => {
        useUrl("tab=security");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(
            screen.getByRole("heading", { level: 2, name: TAB_LABELS.security })
        ).toBeTruthy();
        expect(screen.getByText(SECTION_DESCRIPTIONS.security)).toBeTruthy();
        expect(screen.getByText("security-panel")).toBeTruthy();
    });
});

describe("AccountTabs — a seção acompanha a URL", () => {
    it("troca a seção quando a URL muda sem remontar o componente", async () => {
        useUrl("tab=security");
        const AccountTabs = await loadAccountTabs();
        const { rerender } = render(<AccountTabs account={undefined} />);
        expect(selectedTab()?.textContent).toBe(TAB_LABELS.security);

        useUrl("tab=privacy");
        rerender(<AccountTabs account={undefined} />);

        expect(selectedTab()?.textContent).toBe(TAB_LABELS.privacy);
        expect(screen.getByText("privacy-panel")).toBeTruthy();
    });

    it("ao clicar numa aba, regrava a URL preservando checkout", async () => {
        useUrl("tab=billing&checkout=success");
        const AccountTabs = await loadAccountTabs();
        render(<AccountTabs account={undefined} />);
        replaceStateSpy.mockClear();

        const securityTab = screen.getByRole("tab", {
            name: TAB_LABELS.security,
        });
        act(() => {
            fireEvent.mouseDown(securityTab, { button: 0, ctrlKey: false });
        });

        const url = new URL(lastReplacedUrl() ?? "", "http://localhost");
        expect(url.pathname).toBe("/pt-br/account");
        expect(url.searchParams.get("tab")).toBe("security");
        expect(url.searchParams.get("checkout")).toBe("success");
    });

    it("ao escolher no select, regrava a URL com a seção escolhida", async () => {
        useUrl("tab=profile");
        const AccountTabs = await loadAccountTabs();
        render(<AccountTabs account={undefined} />);
        replaceStateSpy.mockClear();

        fireEvent.change(
            screen.getByRole("combobox", { name: SECTION_NAV_LABEL }),
            { target: { value: "preferences" } }
        );

        expect(lastReplacedUrl()).toBe("/pt-br/account?tab=preferences");
    });

    it("com edição não salva, pede confirmação em vez de trocar de seção", async () => {
        const requestNavigation = vi.fn();
        unsavedChangesMock.mockReturnValue({
            isBlocking: true,
            requestNavigation,
        });
        useUrl("tab=profile");
        const AccountTabs = await loadAccountTabs();
        render(<AccountTabs account={undefined} />);
        replaceStateSpy.mockClear();

        act(() => {
            fireEvent.mouseDown(
                screen.getByRole("tab", { name: TAB_LABELS.security }),
                { button: 0, ctrlKey: false }
            );
        });
        fireEvent.change(
            screen.getByRole("combobox", { name: SECTION_NAV_LABEL }),
            { target: { value: "preferences" } }
        );

        // Radix reports the tab change on press and again on focus; both ask for it.
        expect(
            new Set(requestNavigation.mock.calls.map(([href]) => href))
        ).toEqual(
            new Set([
                "/pt-br/account?tab=security",
                "/pt-br/account?tab=preferences",
            ])
        );
        expect(replaceStateSpy).not.toHaveBeenCalled();
        expect(selectedTab()?.textContent).toBe(TAB_LABELS.profile);
    });

    it("normaliza a URL sem tab para ?tab=profile", async () => {
        useUrl("");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(lastReplacedUrl()).toBe("/pt-br/account?tab=profile");
        expect(selectedTab()?.textContent).toBe(TAB_LABELS.profile);
    });

    it("normaliza um tab inválido preservando os outros parâmetros", async () => {
        useUrl("tab=xyz&plan=price_1");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        const url = new URL(lastReplacedUrl() ?? "", "http://localhost");
        expect(url.searchParams.get("tab")).toBe("profile");
        expect(url.searchParams.get("plan")).toBe("price_1");
    });

    it("não regrava a URL quando o tab já é válido", async () => {
        useUrl("tab=privacy");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(replaceStateSpy).not.toHaveBeenCalled();
    });
});

describe("AccountTabs — cobrança por modo de produto", () => {
    it("renderiza a seção billing no modo subscription", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "subscription");
        useUrl("tab=billing");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(selectedTab()?.textContent).toBe(TAB_LABELS.billing);
        expect(screen.getByText("billing-panel")).toBeTruthy();
    });

    it("tira a seção billing da lista e do select no modo simple", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "simple");
        useUrl("tab=profile");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(screen.getAllByRole("tab")).toHaveLength(SIMPLE_MODE_TAB_COUNT);
        expect(
            screen.queryByRole("tab", { name: TAB_LABELS.billing })
        ).toBeNull();
        expect(
            screen.queryByRole("option", { name: TAB_LABELS.billing })
        ).toBeNull();
    });

    it("abre o perfil e normaliza a URL quando o link pede ?tab=billing no modo simple", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "simple");
        useUrl("tab=billing");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} />);

        expect(selectedTab()?.textContent).toBe(TAB_LABELS.profile);
        expect(screen.queryByText("billing-panel")).toBeNull();
        expect(lastReplacedUrl()).toBe("/pt-br/account?tab=profile");
    });
});

describe("AccountTabs — área do admin", () => {
    const ADMIN_TAB_LABELS = [
        TAB_LABELS.profile,
        TAB_LABELS.security,
        TAB_LABELS.preferences,
    ];

    const propsOf = (label: string) =>
        panelPropsMock.mock.calls.find(([panel]) => panel === label)?.[1];

    it("lista só perfil, segurança e preferências na lista e no select, mesmo no modo subscription", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "subscription");
        useUrl("tab=profile");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} area="admin" />);

        expect(
            screen.getAllByRole("tab").map((tab) => tab.textContent)
        ).toEqual(ADMIN_TAB_LABELS);
        const select = screen.getByRole("combobox", {
            name: SECTION_NAV_LABEL,
        });
        expect(
            Array.from(
                select.querySelectorAll("option"),
                (option) => option.textContent
            )
        ).toEqual(ADMIN_TAB_LABELS);
    });

    it.each(["billing", "privacy"])(
        "abre o perfil e normaliza a URL quando o link pede ?tab=%s",
        async (tab) => {
            vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "subscription");
            useUrl(`tab=${tab}`);
            const AccountTabs = await loadAccountTabs();

            render(<AccountTabs account={undefined} area="admin" />);

            expect(selectedTab()?.textContent).toBe(TAB_LABELS.profile);
            expect(lastReplacedUrl()).toBe("/pt-br/account?tab=profile");
            expect(propsOf("billing")).toBeUndefined();
            expect(propsOf("privacy")).toBeUndefined();
        }
    );

    it("usa a descrição de segurança do admin", async () => {
        useUrl("tab=security");
        const AccountTabs = await loadAccountTabs();

        render(<AccountTabs account={undefined} area="admin" />);

        expect(screen.getByText(ADMIN_SECURITY_DESCRIPTION)).toBeTruthy();
        expect(screen.queryByText(SECTION_DESCRIPTIONS.security)).toBeNull();
    });

    it.each([
        ["admin", "profile", { allowEmailChange: false }],
        ["admin", "security", { passwordOnly: true }],
        ["admin", "preferences", { accountPath: "/admin/account" }],
        ["common", "profile", { allowEmailChange: true }],
        ["common", "security", { passwordOnly: false }],
        ["common", "preferences", { accountPath: "/account" }],
    ] as const)(
        "na área %s, configura a seção %s",
        async (area, tab, expectedProps) => {
            useUrl(`tab=${tab}`);
            const AccountTabs = await loadAccountTabs();

            render(<AccountTabs account={undefined} area={area} />);

            expect(propsOf(tab)).toMatchObject(expectedProps);
        }
    );
});

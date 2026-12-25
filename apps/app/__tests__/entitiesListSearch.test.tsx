import { UserRoleLevel } from "@repo/auth/types";
import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { entity: { list: (...args: unknown[]) => listMock(...args) } },
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage",
    () => ({ useEntityUsage: () => ({ data: undefined }) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud",
    () => ({
        useEntityCrud: () => ({
            deleteEntityMutation: { mutate: vi.fn() },
            toggleEntityStatusMutation: { mutate: vi.fn(), isPending: false },
        }),
    })
);

const { EntitiesListClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient"
);
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const tableCopy = getDictionary().dictionary.components.table;
const neverAnswers = () => new Promise<never>(vi.fn());

function entity(name: string) {
    return {
        id: name,
        name,
        description: "",
        type: EntityType.CUSTOMER,
        photo: null,
        genre: null,
        birthdate: null,
        enabled: true,
        userId: "p1",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

const page = (...names: string[]) => ({
    items: names.map(entity),
    nextCursor: null,
});

let queryClient: QueryClient;

function renderList() {
    const panelStore = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);

    return render(
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={panelStore}>
                <EntitiesListClient />
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
}

const field = () =>
    screen.getByRole("searchbox", { name: tableCopy.searchLabel });
const type = (value: string) =>
    fireEvent.change(field(), { target: { value } });
const searchedTerms = () =>
    listMock.mock.calls.flatMap(([query]) =>
        query.search ? [query.search] : []
    );

beforeEach(() => {
    queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
    });
    listMock.mockReset();
    listMock.mockImplementation((query: { search?: string }) =>
        Promise.resolve(query.search ? page("Zacarias") : page("Acme"))
    );
});

describe("EntitiesListClient search", () => {
    it("asks the server once per pause, keeping the rows and the field meanwhile", async () => {
        renderList();
        await screen.findByText("Acme");

        for (const value of ["z", "za", "zac"]) {
            type(value);
        }
        expect(screen.getByText("Acme")).toBeTruthy();
        expect(screen.getByRole("switch").hasAttribute("disabled")).toBe(true);

        await screen.findByText("Zacarias");
        expect(searchedTerms()).toEqual(["zac"]);
        expect(screen.queryByText("Acme")).toBeNull();
        expect(screen.getByRole("switch").hasAttribute("disabled")).toBe(false);
    });

    it("goes back to the list as soon as the field is cleared", async () => {
        renderList();
        await screen.findByText("Acme");
        type("zac");
        await screen.findByText("Zacarias");

        type("");

        expect(screen.getByText("Acme")).toBeTruthy();
    });

    it("keeps the field on screen when the search fails", async () => {
        listMock.mockImplementation((query: { search?: string }) =>
            query.search
                ? Promise.reject(new Error("boom"))
                : Promise.resolve(page("Acme"))
        );
        renderList();
        await screen.findByText("Acme");

        type("zac");

        await screen.findByRole("alert");
        expect((field() as HTMLInputElement).value).toBe("zac");
        type("");
        await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
        expect(screen.getByText("Acme")).toBeTruthy();
    });

    it("shows loading, not an empty result, when the cache is reset under an active search", async () => {
        renderList();
        await screen.findByText("Acme");
        type("zac");
        await screen.findByText("Zacarias");
        listMock.mockImplementation(neverAnswers);

        act(() => {
            queryClient.resetQueries();
        });

        await waitFor(() => expect(screen.queryByText("Zacarias")).toBeNull());
        expect(screen.getByRole("table").getAttribute("aria-busy")).toBe(
            "true"
        );
        expect(
            screen.queryByText(
                tableCopy.searchNoResults.replace("{term}", "zac")
            )
        ).toBeNull();
    });

    it("loads the next page of a search from its cursor", async () => {
        listMock.mockImplementation(
            (query: { search?: string; cursor?: string | null }) => {
                if (!query.search) {
                    return Promise.resolve(page("Acme"));
                }
                return Promise.resolve(
                    query.cursor
                        ? page("Zeca")
                        : { ...page("Zacarias"), nextCursor: "c1" }
                );
            }
        );
        renderList();
        await screen.findByText("Acme");
        type("z");
        await screen.findByText("Zacarias");

        fireEvent.click(
            screen.getByRole("button", { name: tableCopy.loadMore })
        );

        await screen.findByText("Zeca");
        expect(screen.getByText("Zacarias")).toBeTruthy();
        expect(listMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ search: "z", cursor: "c1" })
        );
        expect(
            screen.queryByRole("button", { name: tableCopy.loadMore })
        ).toBeNull();
    });

    it("replaces the rows with the error when the next page of a search fails", async () => {
        listMock.mockImplementation(
            (query: { search?: string; cursor?: string | null }) => {
                if (!query.search) {
                    return Promise.resolve(page("Acme"));
                }
                return query.cursor
                    ? Promise.reject(new Error("boom"))
                    : Promise.resolve({
                          ...page("Zacarias"),
                          nextCursor: "c1",
                      });
            }
        );
        renderList();
        await screen.findByText("Acme");
        type("z");
        await screen.findByText("Zacarias");

        fireEvent.click(
            screen.getByRole("button", { name: tableCopy.loadMore })
        );

        await screen.findByRole("alert");
        expect(screen.queryByText("Zacarias")).toBeNull();
        expect((field() as HTMLInputElement).value).toBe("z");
    });
});

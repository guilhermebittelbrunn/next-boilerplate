import { UserRoleLevel } from "@repo/auth/types";
import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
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
    cleanup();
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
});

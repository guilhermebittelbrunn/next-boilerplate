import { EntityType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/lib/queryKeys";

const { updateMock, findByIdMock, pushMock, errorAlertMock } = vi.hoisted(
    () => ({
        updateMock: vi.fn(),
        findByIdMock: vi.fn(),
        pushMock: vi.fn(),
        errorAlertMock: vi.fn(),
    })
);

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, back: vi.fn() }),
    useParams: () => ({ locale: "pt-br", id: "entity-1" }),
    usePathname: () => "/pt-br/entities/edit/entity-1",
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));
vi.mock("@/shared/hooks/useAuthorizedQuery", async () => ({
    useAuthorizedQuery: (await import("@tanstack/react-query")).useQuery,
}));
const { storageEnabledMock } = vi.hoisted(() => ({
    storageEnabledMock: vi.fn(() => false),
}));
vi.mock("@/shared/lib/storageEnabled", () => ({
    isStorageEnabled: storageEnabledMock,
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { entity: { update: updateMock, findById: findByIdMock } },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: errorAlertMock }),
}));

const { EditEntityClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient"
);

const LOADED_AT = "2026-01-01T00:00:00.000Z";
const SAVED_AT = "2026-01-02T00:00:00.000Z";
const ENTITY = {
    id: "entity-1",
    name: "Acme",
    description: "",
    type: EntityType.CUSTOMER,
    photo: null,
    attachments: [],
    genre: null,
    birthdate: null,
    enabled: true,
    createdAt: LOADED_AT,
    updatedAt: LOADED_AT,
};
const CURRENT = {
    ...ENTITY,
    name: "Saved by someone else",
    updatedAt: SAVED_AT,
};
const CONFLICT = {
    response: { data: { error: { code: "RECORD_CHANGED" } } },
};
const ANY_NAME_RE = /Acme|Typed|someone/;
const TITLE = "Este registro mudou enquanto você editava";

let queryClient: QueryClient;

const nameInput = () =>
    screen.getByDisplayValue(ANY_NAME_RE) as HTMLInputElement;

const submit = () =>
    document.querySelector<HTMLButtonElement>(
        'button[type="submit"]'
    ) as HTMLButtonElement;

const button = (name: string) =>
    screen.getByRole<HTMLButtonElement>("button", { name });

const type = (value: string) =>
    fireEvent.change(nameInput(), { target: { value } });

const save = () =>
    act(async () => {
        fireEvent.submit(submit().closest("form") as HTMLFormElement);
        await Promise.resolve();
    });

async function reachConflict() {
    render(
        <QueryClientProvider client={queryClient}>
            <EditEntityClient />
        </QueryClientProvider>
    );
    await screen.findByDisplayValue("Acme");
    type("Typed");
    await save();
    await screen.findByText(TITLE);
}

beforeEach(() => {
    vi.clearAllMocks();
    // Radix measures its radios and switches, which jsdom cannot.
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        }
    );
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false, staleTime: 60_000 },
            mutations: { retry: false },
        },
    });
    queryClient.setQueryData(queryKeys.entities.detail("entity-1"), ENTITY);
    storageEnabledMock.mockReturnValue(false);
    updateMock.mockRejectedValueOnce(CONFLICT).mockResolvedValue({ id: "x" });
    findByIdMock.mockResolvedValue(CURRENT);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("entity edit · conflict", () => {
    it("asks what to do, without a toast", async () => {
        await reachConflict();

        expect(updateMock.mock.calls[0]?.[1].expectedUpdatedAt).toBe(LOADED_AT);
        expect(errorAlertMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it.each([
        ["the button", () => fireEvent.click(button("Continuar editando"))],
        [
            "Escape",
            () =>
                fireEvent.keyDown(screen.getByRole("alertdialog"), {
                    key: "Escape",
                }),
        ],
    ])("keeps what was typed when closed with %s", async (_label, close) => {
        await reachConflict();

        close();

        await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
        expect(nameInput().value).toBe("Typed");
        expect(document.activeElement).toBe(submit());
    });

    it("loads the current version and saves over it next time", async () => {
        await reachConflict();

        fireEvent.click(button("Carregar a versão atual"));

        await screen.findByDisplayValue("Saved by someone else");
        await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
        type("Typed again");
        await save();
        await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
        expect(updateMock.mock.calls[1]?.[1].expectedUpdatedAt).toBe(SAVED_AT);
    });

    it("keeps the form when the current version cannot be loaded", async () => {
        findByIdMock.mockRejectedValue(new Error("offline"));
        await reachConflict();

        fireEvent.click(button("Carregar a versão atual"));

        await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(nameInput().value).toBe("Typed");
    });

    it("saves anyway without a version and leaves", async () => {
        await reachConflict();

        fireEvent.click(button("Salvar por cima"));

        await waitFor(() => expect(pushMock).toHaveBeenCalled());
        const body = updateMock.mock.calls[1]?.[1];
        expect(body.name).toBe("Typed");
        expect(body.expectedUpdatedAt).toBeUndefined();
        expect(body.photo).toBeUndefined();
    });

    it("locks every way out while one is running", async () => {
        findByIdMock.mockReturnValue(new Promise(vi.fn()));
        await reachConflict();

        fireEvent.click(button("Carregar a versão atual"));

        await waitFor(() =>
            expect(button("Salvar por cima").disabled).toBe(true)
        );
        expect(button("Continuar editando").disabled).toBe(true);
        fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
        expect(screen.getByText(TITLE)).toBeTruthy();
    });

    it("sends the version that filled the form, not the newest in the cache", async () => {
        updateMock.mockReset().mockResolvedValue({ id: "x" });
        render(
            <QueryClientProvider client={queryClient}>
                <EditEntityClient />
            </QueryClientProvider>
        );
        await screen.findByDisplayValue("Acme");
        type("Typed");

        act(() => {
            queryClient.setQueryData(
                queryKeys.entities.detail("entity-1"),
                CURRENT
            );
        });
        await save();

        await waitFor(() => expect(updateMock).toHaveBeenCalled());
        expect(updateMock.mock.calls[0]?.[1].expectedUpdatedAt).toBe(LOADED_AT);
    });
});

describe("entity edit · stored photo", () => {
    const PHOTO = "https://images.example.com/face.png";

    beforeEach(() => {
        queryClient.setQueryData(queryKeys.entities.detail("entity-1"), {
            ...ENTITY,
            photo: PHOTO,
        });
    });

    it("never sends back a photo the person did not change", async () => {
        await reachConflict();

        fireEvent.click(button("Salvar por cima"));

        await waitFor(() => expect(pushMock).toHaveBeenCalled());
        expect(updateMock.mock.calls[0]?.[1].photo).toBeUndefined();
        expect(updateMock.mock.calls[1]?.[1].photo).toBeUndefined();
    });

    it("locks the photo field while the record is being saved", async () => {
        storageEnabledMock.mockReturnValue(true);
        updateMock.mockReset().mockReturnValue(new Promise(vi.fn()));
        render(
            <QueryClientProvider client={queryClient}>
                <EditEntityClient />
            </QueryClientProvider>
        );
        await screen.findByDisplayValue("Acme");
        const photoInput = () =>
            document.querySelector<HTMLInputElement>(
                'input[type="file"][accept^="image"]'
            );
        expect(photoInput()?.disabled).toBe(false);

        type("Typed");
        await save();

        await waitFor(() => expect(photoInput()?.disabled).toBe(true));
    });
});

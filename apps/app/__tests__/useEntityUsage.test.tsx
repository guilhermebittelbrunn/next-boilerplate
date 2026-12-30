import { UserRoleLevel } from "@repo/auth/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { usageMock, createMock, updateMock, deleteMock, restoreMock } =
    vi.hoisted(() => ({
        usageMock: vi.fn(),
        createMock: vi.fn(),
        updateMock: vi.fn(),
        deleteMock: vi.fn(),
        restoreMock: vi.fn(),
    }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            usage: () => usageMock(),
            create: (...args: unknown[]) => createMock(...args),
            update: (...args: unknown[]) => updateMock(...args),
            delete: (...args: unknown[]) => deleteMock(...args),
            restore: (...args: unknown[]) => restoreMock(...args),
        },
    },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: vi.fn() }),
}));
vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({
        locale: "pt-br",
        dictionary: {
            apps: {
                app: {
                    pages: {
                        common: {
                            entities: {
                                messages: {
                                    created: "c",
                                    updated: "u",
                                    deleted: "d",
                                    restored: "r",
                                    undo: "undo",
                                },
                            },
                        },
                    },
                },
            },
        },
    }),
}));
vi.mock("@repo/shared/utils/helpers/formattedError", () => ({
    default: class FormattedError {
        error: unknown;
        constructor(error: unknown) {
            this.error = error;
        }
    },
}));
vi.mock("@repo/shared/utils/helpers/handleClientError", () => ({
    handleClientError: () => "error",
}));

const { useEntityUsage } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage"
);
const { useEntityCrud } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const USAGE = { limit: 3, used: 2 };
const SETTLE_MS = 20;
const PROVIDER_STALE_TIME_MS = 60_000;

const FORM_VALUES = {
    name: "qa-plan-limits",
    description: "",
    type: "franchise",
    photo: "",
    attachments: [],
    genre: "unset",
    birthdate: "",
    enabled: true,
} as never;

let queryClient: QueryClient;
let panelStore: ReturnType<typeof createPanelStore>;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={panelStore}>
                {children}
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
}

function buildPanelStore(sdkAuthorized: boolean) {
    const store = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    store.getState().setSdkAuthorized(sdkAuthorized);
    return store;
}

beforeEach(() => {
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    panelStore = buildPanelStore(true);
    for (const mock of [
        usageMock,
        createMock,
        updateMock,
        deleteMock,
        restoreMock,
    ]) {
        mock.mockReset();
    }
    usageMock.mockResolvedValue(USAGE);
});

describe("useEntityUsage", () => {
    it("caches the usage under the key the RSC prefetch writes to", async () => {
        const { result } = renderHook(() => useEntityUsage(), { wrapper });

        await waitFor(() => expect(result.current.data).toEqual(USAGE));
        expect(queryClient.getQueryData(queryKeys.entities.usage())).toEqual(
            USAGE
        );
    });

    it("waits for the SDK to carry the token before querying", async () => {
        panelStore = buildPanelStore(false);
        const { result } = renderHook(() => useEntityUsage(), { wrapper });

        await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
        expect(usageMock).not.toHaveBeenCalled();
        expect(result.current.data).toBeUndefined();
    });

    it("reuses the prefetched usage without calling the API on mount", async () => {
        queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false, staleTime: PROVIDER_STALE_TIME_MS },
            },
        });
        queryClient.setQueryData(queryKeys.entities.usage(), USAGE);

        const { result } = renderHook(() => useEntityUsage(), { wrapper });

        expect(result.current.data).toEqual(USAGE);
        await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
        expect(usageMock).not.toHaveBeenCalled();
    });
});

describe("useEntityCrud · the usage against the plan limit", () => {
    it("invalidates the usage after a create", async () => {
        createMock.mockResolvedValue({ id: "1" });
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.createEntityMutation.mutate(FORM_VALUES);
        await waitFor(() =>
            expect(result.current.createEntityMutation.isSuccess).toBe(true)
        );

        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.entities.usage(),
        });
    });

    it("invalidates the usage after a delete", async () => {
        deleteMock.mockResolvedValue(undefined);
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.deleteEntityMutation.mutate("1");
        await waitFor(() =>
            expect(result.current.deleteEntityMutation.isSuccess).toBe(true)
        );

        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.entities.usage(),
        });
    });

    it("invalidates the usage after a restore", async () => {
        restoreMock.mockResolvedValue({ id: "1" });
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.restoreEntityMutation.mutate("1");
        await waitFor(() =>
            expect(result.current.restoreEntityMutation.isSuccess).toBe(true)
        );

        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.entities.usage(),
        });
    });

    it("leaves the usage alone on update and toggle, which keep the count", async () => {
        updateMock.mockResolvedValue({ id: "1" });
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.updateEntityMutation.mutate({
            ...(FORM_VALUES as object),
            initialAttachments: [],
            initialPhoto: "",
            id: "1",
        } as never);
        await waitFor(() =>
            expect(result.current.updateEntityMutation.isSuccess).toBe(true)
        );
        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });
        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );

        expect(invalidateSpy).not.toHaveBeenCalledWith({
            queryKey: queryKeys.entities.usage(),
        });
    });

    it("refetches an observed usage after a delete, so the list shows one less", async () => {
        deleteMock.mockResolvedValue(undefined);
        const { result: usage } = renderHook(() => useEntityUsage(), {
            wrapper,
        });
        await waitFor(() => expect(usage.current.data).toEqual(USAGE));
        usageMock.mockResolvedValue({ limit: 3, used: 1 });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.deleteEntityMutation.mutate("1");

        await waitFor(() =>
            expect(usage.current.data).toEqual({ limit: 3, used: 1 })
        );
        expect(usageMock).toHaveBeenCalledTimes(2);
    });
});

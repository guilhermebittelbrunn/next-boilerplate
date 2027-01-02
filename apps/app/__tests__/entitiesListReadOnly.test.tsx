import { EntityType } from "@repo/sdk/src/types";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    panelMock,
    listEntitiesMock,
    entityUsageMock,
    deleteMutateMock,
    toggleMutateMock,
} = vi.hoisted(() => ({
    panelMock: vi.fn(),
    listEntitiesMock: vi.fn(),
    entityUsageMock: vi.fn(),
    deleteMutateMock: vi.fn(),
    toggleMutateMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useListEntities",
    () => ({ useListEntities: () => listEntitiesMock() })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage",
    () => ({ useEntityUsage: () => ({ data: entityUsageMock() }) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityExport",
    () => ({
        useEntityExport: () => ({ exportList: vi.fn(), isExporting: false }),
    })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud",
    () => ({
        useEntityCrud: () => ({
            deleteEntityMutation: { mutate: deleteMutateMock },
            toggleEntityStatusMutation: {
                mutate: toggleMutateMock,
                isPending: false,
                variables: undefined,
            },
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityBulkActions",
    () => ({
        useEntityBulkActions: () => ({
            deleteEntitiesMutation: { isPending: false },
            restoreEntitiesMutation: { isPending: false },
            updateEntitiesStatusMutation: { isPending: false },
        }),
    })
);

/**
 * Stand-ins for the design-system primitives: `Table` runs the column renderers so the real
 * `Switch` and the real handlers are exercised, and `ActionsMenu` mirrors the contract of
 * the shared component — an item only exists when its handler was provided.
 */
vi.mock(
    "@repo/design-system/components/ui/add-button",
    () => import("@repo/design-system/components/ui")
);
vi.mock(
    "@repo/design-system/components/ui/action-menu",
    () => import("@repo/design-system/components/ui")
);
vi.mock(
    "@repo/design-system/components/ui/table",
    () => import("@repo/design-system/components/ui")
);
vi.mock("@repo/design-system/components/ui", () => ({
    AddButton: ({
        disabled,
        onClick,
    }: {
        disabled?: boolean;
        onClick?: () => void;
    }) => (
        <button
            data-testid="add-entity"
            disabled={disabled}
            onClick={onClick}
            type="button"
        >
            add
        </button>
    ),
    ActionsMenu: ({
        onEdit,
        onDelete,
    }: {
        onEdit?: () => void;
        onDelete?: () => void;
    }) => (
        <div>
            {onEdit ? (
                <button
                    data-testid="edit-entity"
                    onClick={onEdit}
                    type="button"
                >
                    edit
                </button>
            ) : null}
            {onDelete ? (
                <button
                    data-testid="delete-entity"
                    onClick={onDelete}
                    type="button"
                >
                    delete
                </button>
            ) : null}
        </div>
    ),
    Table: <TRow,>({
        columns,
        dataSource,
        selection,
    }: {
        columns: {
            dataIndex: string;
            render?: (value: unknown, row: TRow) => ReactNode;
        }[];
        dataSource: TRow[];
        selection?: object;
    }) => (
        <div data-selectable={Boolean(selection)} data-testid="table">
            {dataSource.map((row, rowIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: stable fixture order
                <div data-testid="table-row" key={rowIndex}>
                    {columns.map((column) => (
                        <div key={column.dataIndex}>
                            {column.render?.(
                                (row as Record<string, unknown>)[
                                    column.dataIndex
                                ],
                                row
                            )}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    ),
}));

const { EntitiesListClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient"
);

const ENTITY = {
    id: "entity-1",
    name: "Acme",
    description: "A customer",
    type: EntityType.CUSTOMER,
    photo: null,
    genre: null,
    birthdate: null,
    enabled: true,
    userId: "common-9",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function givenPanel(panel: {
    isImpersonating: boolean;
    impersonatedLabel?: string | null;
    impersonatedFirebaseUid?: string | null;
}) {
    panelMock.mockReturnValue({
        impersonatedFirebaseUid: null,
        impersonatedLabel: null,
        ...panel,
    });
}

function isDisabled(element: HTMLElement | null) {
    return element?.hasAttribute("disabled") ?? false;
}

function firstSwitch() {
    return document.querySelector<HTMLElement>('[role="switch"]');
}

beforeEach(() => {
    // Vitest runs without globals here, so RTL never auto-unmounts between cases.
    cleanup();
    panelMock.mockReset();
    listEntitiesMock.mockReset();
    entityUsageMock.mockReset();
    entityUsageMock.mockReturnValue(undefined);
    deleteMutateMock.mockReset();
    toggleMutateMock.mockReset();
    listEntitiesMock.mockReturnValue({
        data: [ENTITY],
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
        error: null,
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
    });
});

describe("EntitiesListClient while acting as another user", () => {
    it("suppresses every mutating affordance and explains why", () => {
        givenPanel({
            isImpersonating: true,
            impersonatedFirebaseUid: "target-1234567890",
            impersonatedLabel: "Alice",
        });

        render(<EntitiesListClient />);

        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(true);
        for (const name of ["Exportar todas", "Importar planilha"]) {
            expect(isDisabled(screen.getByRole("button", { name }))).toBe(true);
        }
        expect(isDisabled(firstSwitch())).toBe(true);
        expect(
            screen.getByRole("switch", {
                name: `Entidade ativa: ${ENTITY.name}`,
            })
        ).toBe(firstSwitch());
        expect(screen.queryByTestId("delete-entity")).toBeNull();
        // Reading a record is still the point of the mode.
        expect(screen.getByTestId("edit-entity")).toBeTruthy();
        expect(screen.getByRole("alert").textContent).toContain("Alice");
        expect(screen.getByTestId("table").dataset.selectable).toBe("false");
        expect(screen.queryByRole("status")).toBeNull();
    });

    it("falls back to the truncated uid before the display name hydrates", () => {
        givenPanel({
            isImpersonating: true,
            impersonatedFirebaseUid: "target-1234567890",
            impersonatedLabel: null,
        });

        render(<EntitiesListClient />);

        const notice = screen.getByRole("alert");
        expect(notice.textContent).toContain("target-1");
        expect(notice.textContent).not.toContain("null");
    });

    it("leaves a common user's own list untouched", () => {
        givenPanel({ isImpersonating: false });

        render(<EntitiesListClient />);

        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(false);
        expect(isDisabled(firstSwitch())).toBe(false);
        expect(
            screen.getByRole("switch", {
                name: `Entidade ativa: ${ENTITY.name}`,
            })
        ).toBe(firstSwitch());
        expect(screen.getByTestId("delete-entity")).toBeTruthy();
        expect(screen.getByTestId("edit-entity")).toBeTruthy();
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.getByTestId("table").dataset.selectable).toBe("true");
    });
});

describe("EntitiesListClient page header", () => {
    it("renders the add action next to the page title and keeps the breadcrumb bar free of it", () => {
        givenPanel({ isImpersonating: false });

        render(<EntitiesListClient />);

        const title = screen.getByRole("heading", { level: 1 });
        const addButton = screen.getByTestId("add-entity");
        const breadcrumbBar = document.querySelector("header");

        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(breadcrumbBar?.contains(addButton)).toBe(false);
        expect(breadcrumbBar?.contains(title)).toBe(false);
        expect(title.parentElement?.parentElement?.contains(addButton)).toBe(
            true
        );
    });

    it("keeps the title visible while the list is loading", () => {
        givenPanel({ isImpersonating: false });
        listEntitiesMock.mockReturnValue({
            data: [],
            isLoading: true,
            isFetching: true,
            refetch: vi.fn(),
            error: null,
            fetchNextPage: vi.fn(),
            hasNextPage: false,
            isFetchingNextPage: false,
        });

        render(<EntitiesListClient />);

        expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
        expect(screen.getByTestId("add-entity")).toBeTruthy();
        expect(screen.queryByTestId("table")).toBeNull();
    });
});

const USAGE_TEXT = /entidades no seu plano/;

describe("EntitiesListClient against the plan limit", () => {
    const limitTitle = "Limite do plano atingido";
    const nearTitle = "Perto do limite do plano";

    it.each([
        [{ limit: 10, used: 7 }, false, false],
        [{ limit: 10, used: 8 }, true, false],
        [{ limit: 10, used: 9 }, true, false],
        [{ limit: 10, used: 10 }, false, true],
        [{ limit: 3, used: 2 }, false, false],
    ])("warns before the limit and never twice (%o)", (usage, near, full) => {
        givenPanel({ isImpersonating: false });
        entityUsageMock.mockReturnValue(usage);

        render(<EntitiesListClient />);

        expect(Boolean(screen.queryByText(nearTitle))).toBe(near);
        expect(Boolean(screen.queryByText(limitTitle))).toBe(full);
        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(full);
    });

    it("shows nothing new when no limit applies", () => {
        givenPanel({ isImpersonating: false });
        entityUsageMock.mockReturnValue({ limit: null, used: null });

        render(<EntitiesListClient />);

        expect(screen.queryByText(USAGE_TEXT)).toBeNull();
        expect(screen.queryByText(limitTitle)).toBeNull();
        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(false);
    });

    it("shows nothing new while the usage has not loaded", () => {
        givenPanel({ isImpersonating: false });

        render(<EntitiesListClient />);

        expect(screen.queryByText(USAGE_TEXT)).toBeNull();
        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(false);
    });

    it("shows the usage below the limit and keeps creating open", () => {
        givenPanel({ isImpersonating: false });
        entityUsageMock.mockReturnValue({ limit: 3, used: 2 });

        render(<EntitiesListClient />);

        expect(screen.getByText("2 de 3 entidades no seu plano")).toBeTruthy();
        expect(screen.queryByText(limitTitle)).toBeNull();
        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(false);
    });

    it("invites to change plans and disables creating at the limit", () => {
        givenPanel({ isImpersonating: false });
        entityUsageMock.mockReturnValue({ limit: 3, used: 3 });

        render(<EntitiesListClient />);

        expect(screen.getByText("3 de 3 entidades no seu plano")).toBeTruthy();
        expect(screen.getByText(limitTitle)).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Ver planos" })
                .getAttribute("href")
        ).toContain("/account?tab=billing");
        expect(isDisabled(screen.getByTestId("add-entity"))).toBe(true);
    });
});

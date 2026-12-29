import { globalTranslations } from "@repo/internationalization/translations/global";
import { EntityType } from "@repo/sdk/src/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock, findEntityMock } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    findEntityMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, back: vi.fn() }),
    useParams: () => ({ locale: "pt-br", id: "entity-1" }),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({
        isImpersonating: false,
        impersonatedFirebaseUid: null,
        impersonatedLabel: null,
    }),
}));
vi.mock("@/shared/hooks/useFileUpload", () => ({
    useFileUpload: () => ({ uploadFile: vi.fn(), isUploading: false }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud",
    () => ({
        useEntityCrud: () => ({
            createEntityMutation: { mutate: vi.fn(), isPending: false },
            updateEntityMutation: { mutate: vi.fn(), isPending: false },
        }),
    })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useFindEntityById",
    () => ({ useFindEntityById: () => findEntityMock() })
);

class NoopObserver {
    observe() {
        return;
    }
    unobserve() {
        return;
    }
    disconnect() {
        return;
    }
}
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;

const { UnsavedChangesProvider } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const CreateEntityPage = (
    await import(
        "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page"
    )
).default;
const { EditEntityClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient"
);

const dictionary = globalTranslations["pt-br"];
const unsavedChangesCopy = dictionary.apps.app.shared.unsavedChanges;
const LIST_URL = "/pt-br/entities";

const ENTITY = {
    id: "entity-1",
    name: "Acme",
    description: "A customer",
    type: EntityType.CUSTOMER,
    photo: null,
    attachments: [],
    genre: null,
    birthdate: "2000-05-10",
    enabled: true,
    userId: "common-9",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function backButton() {
    return screen.getByRole("button", {
        name: dictionary.components.footer.back,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    findEntityMock.mockReturnValue({
        data: ENTITY,
        isLoading: false,
        isError: false,
    });
});

describe.each([
    ["criação", () => <CreateEntityPage />],
    ["edição", () => <EditEntityClient />],
])("formulário de entity (%s) — Voltar", (_label, renderPage) => {
    it("sem alteração, volta direto para a lista", () => {
        render(<UnsavedChangesProvider>{renderPage()}</UnsavedChangesProvider>);

        fireEvent.click(backButton());

        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(pushMock).toHaveBeenCalledWith(LIST_URL);
    });

    it("com alteração no nome, abre o diálogo em vez de navegar", () => {
        render(<UnsavedChangesProvider>{renderPage()}</UnsavedChangesProvider>);

        fireEvent.change(screen.getAllByRole("textbox")[0], {
            target: { value: "qa-unsaved-guard" },
        });
        fireEvent.click(backButton());

        expect(screen.getByText(unsavedChangesCopy.title)).toBeTruthy();
        expect(pushMock).not.toHaveBeenCalled();
    });
});

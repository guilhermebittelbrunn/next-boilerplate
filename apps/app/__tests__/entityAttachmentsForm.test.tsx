import { EntityType } from "@repo/sdk/src/types";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    storageEnabled,
    createPending,
    uploadMock,
    updateMutateMock,
    findEntityMock,
} = vi.hoisted(() => ({
    createPending: { value: false },
    storageEnabled: { value: true },
    uploadMock: vi.fn(),
    updateMutateMock: vi.fn(),
    findEntityMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br", id: "entity-1" }),
    usePathname: () => "/pt-br/entities/edit/entity-1",
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));
vi.mock("@/shared/lib/storageEnabled", () => ({
    isStorageEnabled: () => storageEnabled.value,
}));
vi.mock("@/shared/hooks/useAttachments", () => ({
    useAttachments: () => ({
        uploadAttachment: uploadMock,
        downloadAttachment: vi.fn(),
    }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud",
    () => ({
        useEntityCrud: () => ({
            createEntityMutation: {
                mutate: vi.fn(),
                isPending: createPending.value,
            },
            updateEntityMutation: {
                mutate: updateMutateMock,
                isPending: false,
            },
        }),
    })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useFindEntityById",
    () => ({ useFindEntityById: () => findEntityMock() })
);

const { EditEntityClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient"
);

const { default: CreateEntityPage } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page"
);

const SAVED = {
    id: "saved",
    name: "saved.pdf",
    contentType: "application/pdf",
    size: 2048,
};
const ENTITY = {
    id: "entity-1",
    name: "Acme",
    description: "",
    type: EntityType.CUSTOMER,
    photo: null,
    attachments: [SAVED],
    genre: null,
    birthdate: null,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const givenEntity = (entity: typeof ENTITY) =>
    findEntityMock.mockReturnValue({
        data: entity,
        isLoading: false,
        isError: false,
    });

const submit = () =>
    document.querySelector<HTMLButtonElement>(
        'button[type="submit"]'
    ) as HTMLButtonElement;

const pick = () =>
    fireEvent.change(screen.getByTestId("attachments-picker"), {
        target: {
            files: [new File(["%PDF"], "new.pdf", { type: "application/pdf" })],
        },
    });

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
    storageEnabled.value = true;
    createPending.value = false;
    uploadMock.mockReturnValue(new Promise(vi.fn()));
    givenEntity(ENTITY);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("entity form · attachments", () => {
    it("has no documents section without a bucket", () => {
        storageEnabled.value = false;

        render(<EditEntityClient />);

        expect(screen.queryByText("Documentos")).toBeNull();
        expect(screen.queryByTestId("attachments-picker")).toBeNull();
    });

    it("lists what is saved, with the limits of the policy", () => {
        render(<EditEntityClient />);

        expect(screen.getByText("Documentos")).toBeTruthy();
        expect(screen.getByText("saved.pdf")).toBeTruthy();
        expect(
            screen.getByText(
                "PDF, JPG, PNG ou WebP. Até 20 MB cada, no máximo 10."
            )
        ).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Baixar saved.pdf" })
        ).toBeTruthy();
    });

    it("holds the save while a file is on its way", async () => {
        render(<EditEntityClient />);

        pick();

        expect(submit().disabled).toBe(true);
        await act(async () => {
            fireEvent.submit(submit().closest("form") as HTMLFormElement);
            await Promise.resolve();
        });
        expect(updateMutateMock).not.toHaveBeenCalled();
    });

    it("does not reload over an unsaved change to the files", () => {
        const { rerender } = render(<EditEntityClient />);
        fireEvent.click(
            screen.getByRole("button", { name: "Remover saved.pdf" })
        );

        givenEntity({ ...ENTITY, name: "Changed elsewhere" });
        rerender(<EditEntityClient />);

        expect(screen.queryByText("saved.pdf")).toBeNull();
    });

    it("locks the field while the new record is being created", () => {
        createPending.value = true;

        render(<CreateEntityPage />);

        expect(
            screen.getByTestId<HTMLInputElement>("attachments-picker").disabled
        ).toBe(true);
    });
});

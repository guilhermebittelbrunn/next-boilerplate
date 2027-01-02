import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createMock, updateMock } = vi.hoisted(() => ({
    createMock: vi.fn(),
    updateMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { entity: { create: createMock, update: updateMock } },
}));

vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({
        locale: "en",
        dictionary: {
            apps: {
                app: { pages: { common: { entities: { messages: {} } } } },
            },
        },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: vi.fn() }),
}));

const { useEntityCrud } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud"
);

const file = (id: string) => ({
    id,
    name: `${id}.pdf`,
    contentType: "application/pdf",
    size: 1,
});

const VALUES = {
    name: "Name",
    description: "",
    type: "customer",
    photo: "",
    genre: "__none__",
    birthdate: "",
    enabled: true,
};

function render() {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return renderHook(() => useEntityCrud(), { wrapper }).result;
}

beforeEach(() => {
    vi.clearAllMocks();
    createMock.mockResolvedValue({ id: "1" });
    updateMock.mockResolvedValue({ id: "1" });
});

afterEach(cleanup);

describe("useEntityCrud · attachment changes", () => {
    it("sends the ids of the new files on create", async () => {
        const result = render();

        result.current.createEntityMutation.mutate({
            ...VALUES,
            attachments: [file("a")],
        } as never);

        await waitFor(() => expect(createMock).toHaveBeenCalled());
        expect(createMock.mock.calls[0]?.[0].attachments).toEqual({
            add: ["a"],
        });
    });

    it("sends only the difference from what was loaded", async () => {
        const result = render();

        result.current.updateEntityMutation.mutate({
            ...VALUES,
            id: "1",
            initialAttachments: [file("a"), file("b")],
            initialPhoto: "",
            attachments: [file("b"), file("c")],
        } as never);

        await waitFor(() => expect(updateMock).toHaveBeenCalled());
        expect(updateMock.mock.calls[0]?.[1].attachments).toEqual({
            add: ["c"],
            remove: ["a"],
        });
    });

    it("says nothing about files that did not change", async () => {
        const result = render();

        result.current.updateEntityMutation.mutate({
            ...VALUES,
            id: "1",
            initialAttachments: [file("a")],
            initialPhoto: "",
            attachments: [file("a")],
        } as never);

        await waitFor(() => expect(updateMock).toHaveBeenCalled());
        expect(updateMock.mock.calls[0]?.[1].attachments).toBeUndefined();
    });
});

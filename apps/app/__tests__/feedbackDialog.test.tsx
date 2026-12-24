import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createMock, panelMock } = vi.hoisted(() => ({
    createMock: vi.fn(),
    panelMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { feedback: { create: createMock } },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
    usePathname: () => "/pt-br/entities",
    useParams: () => ({ locale: "pt-br" }),
}));

const { FeedbackDialog } = await import(
    "@/shared/components/ui/FeedbackDialog"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const copy = globalTranslations["pt-br"].apps.app.shared.feedback;
const client = new QueryClient();
const onOpenChange = vi.fn();

const dialog = (open: boolean) => (
    <QueryClientProvider client={client}>
        <FeedbackDialog
            onOpenChange={onOpenChange}
            open={open}
            returnFocusRef={{ current: null }}
        />
    </QueryClientProvider>
);
const messageField = () =>
    screen.getByPlaceholderText(copy.messagePlaceholder) as HTMLTextAreaElement;
const submit = () => screen.getByRole("button", { name: copy.submit });

beforeEach(() => {
    createMock.mockReset();
    onOpenChange.mockReset();
    panelMock.mockReturnValue({ isImpersonating: false });
});

// The radio group measures itself, and jsdom has no ResizeObserver.
vi.stubGlobal(
    "ResizeObserver",
    class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
    }
);

afterEach(cleanup);

describe("FeedbackDialog", () => {
    it("shows the page it sends, and clears the draft once accepted", async () => {
        createMock.mockResolvedValue({ id: "f1" });
        render(dialog(true));

        expect(screen.getByText("/entities")).toBeTruthy();
        fireEvent.change(messageField(), { target: { value: " ideia " } });
        fireEvent.click(submit());

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(createMock).toHaveBeenCalledWith({
            type: "suggestion",
            message: "ideia",
            page: "/entities",
            locale: "pt-br",
        });
        expect(messageField().value).toBe("");
    });

    it("keeps the draft after an error and after closing", async () => {
        createMock.mockRejectedValue(new Error("down"));
        const { rerender } = render(dialog(true));

        fireEvent.change(messageField(), { target: { value: "rascunho" } });
        fireEvent.click(submit());
        await waitFor(() => expect(createMock).toHaveBeenCalled());
        expect(onOpenChange).not.toHaveBeenCalled();

        rerender(dialog(false));
        rerender(dialog(true));

        expect(messageField().value).toBe("rascunho");
    });

    it("asks for a message before calling the API", async () => {
        render(dialog(true));

        fireEvent.click(submit());

        expect(
            await screen.findByText(copy.validation.messageRequired)
        ).toBeTruthy();
        expect(createMock).not.toHaveBeenCalled();
    });

    it("cannot send while impersonating", () => {
        panelMock.mockReturnValue({ isImpersonating: true });
        render(dialog(true));

        expect((submit() as HTMLButtonElement).disabled).toBe(true);
    });
});

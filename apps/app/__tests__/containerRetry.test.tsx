import { getDictionary } from "@repo/internationalization/client";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ back: vi.fn(), refresh: refreshMock }),
}));

const { Container } = await import("@/shared/components/ui/Container");
const { default: PageRenderError } = await import(
    "@/shared/components/ui/PageRenderError"
);

const { dictionary } = getDictionary();
const retryLabel = dictionary.components.button.retry;

afterEach(() => {
    cleanup();
    refreshMock.mockReset();
});

describe("Container load error", () => {
    it("offers a retry wired to onRetry", () => {
        const onRetry = vi.fn();
        render(<Container loadError="Falhou." onRetry={onRetry} />);

        fireEvent.click(screen.getByRole("button", { name: retryLabel }));

        expect(screen.getByRole("alert").textContent).toContain("Falhou.");
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("disables the retry while it runs, in the form-only layout too", () => {
        render(
            <Container
                contentOnly
                loadError="Falhou."
                onRetry={vi.fn()}
                retrying
            />
        );

        expect(
            screen
                .getByRole("button", { name: retryLabel })
                .hasAttribute("disabled")
        ).toBe(true);
    });

    it("keeps the error without a retry when none is given", () => {
        render(<Container loadError="Falhou." />);

        expect(screen.queryByRole("button", { name: retryLabel })).toBeNull();
    });
});

describe("PageRenderError", () => {
    it("refreshes the server payload and resets the boundary on retry", () => {
        const reset = vi.fn();
        render(<PageRenderError error={new Error("boom")} reset={reset} />);

        expect(screen.getByRole("alert").textContent).toContain(
            dictionary.apps.app.pages.common.globalError.pageError
        );
        fireEvent.click(screen.getByRole("button", { name: retryLabel }));

        expect(refreshMock).toHaveBeenCalledTimes(1);
        expect(reset).toHaveBeenCalledTimes(1);
    });
});

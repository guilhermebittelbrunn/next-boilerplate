import { getDictionary } from "@repo/internationalization/client";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollToTopButton } from "@/shared/components/ui/ScrollToTopButton";

const buttonLabel = getDictionary().dictionary.components.scrollToTop.ariaLabel;

function renderScrolled(prefersReducedMotion: boolean) {
    vi.stubGlobal(
        "matchMedia",
        (query: string) =>
            ({
                matches:
                    query === "(prefers-reduced-motion: reduce)" &&
                    prefersReducedMotion,
                media: query,
            }) as MediaQueryList
    );
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {
        /* jsdom has no layout to scroll */
    });
    render(<ScrollToTopButton />);
    act(() => {
        Object.defineProperty(window, "scrollY", {
            configurable: true,
            value: 1000,
        });
        window.dispatchEvent(new Event("scroll"));
    });
    return scrollTo;
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("ScrollToTopButton", () => {
    it("rola suave quando não há preferência por movimento reduzido", () => {
        const scrollTo = renderScrolled(false);

        fireEvent.click(screen.getByRole("button", { name: buttonLabel }));

        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    });

    it("salta direto ao topo com movimento reduzido", () => {
        const scrollTo = renderScrolled(true);

        fireEvent.click(screen.getByRole("button", { name: buttonLabel }));

        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
    });
});

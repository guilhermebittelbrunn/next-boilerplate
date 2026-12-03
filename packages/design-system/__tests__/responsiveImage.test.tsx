import ResponsiveImage from "@repo/design-system/components/ui/responsive-image";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
    cleanup();
});

describe("ResponsiveImage", () => {
    it("keeps the accessible name when the image fails to load", () => {
        render(
            <ResponsiveImage
                alt="Ana Souza"
                height={36}
                src="https://broken.example/avatar.png"
                unoptimized
                width={36}
            />
        );

        fireEvent.error(screen.getByRole("img", { name: "Ana Souza" }));

        const fallback = screen.getByRole("img", { name: "Ana Souza" });
        expect(fallback.tagName.toLowerCase()).toBe("svg");
    });

    it("renders nothing without a source", () => {
        const { container } = render(
            <ResponsiveImage alt="Ana Souza" height={36} width={36} />
        );

        expect(container.innerHTML).toBe("");
    });

    it("asks the optimizer for the rendered width, not the viewport", () => {
        render(
            <ResponsiveImage
                alt="Ana Souza"
                height={36}
                src="https://lh3.googleusercontent.com/avatar.png"
                width={36}
            />
        );

        expect(
            screen.getByRole("img", { name: "Ana Souza" }).getAttribute("sizes")
        ).toBe("36px");
    });
});

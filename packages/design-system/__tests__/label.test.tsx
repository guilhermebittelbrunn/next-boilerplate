import { Label } from "@repo/design-system/components/ui/label";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
    cleanup();
});

describe("Label", () => {
    it("marks a required field with an asterisk the screen reader skips", () => {
        render(<Label required>E-mail</Label>);

        const asterisk = screen.getByText("*");
        expect(asterisk.getAttribute("aria-hidden")).toBe("true");
        expect(asterisk.className).toContain("text-destructive");
    });

    it("renders no asterisk when the field is optional", () => {
        render(<Label>E-mail</Label>);

        expect(screen.queryByText("*")).toBeNull();
    });
});

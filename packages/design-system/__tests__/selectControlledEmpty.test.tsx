import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select } from "../components/ui/select";

const options = [{ value: "a", label: "Ana" }];

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe("Select with a null value", () => {
    it("stays controlled from nothing chosen to a choice and back", () => {
        const warn = vi.spyOn(console, "warn");
        const field = (value: string | null) => (
            <Select
                aria-label="pessoa"
                options={options}
                placeholder="Busque"
                value={value}
            />
        );
        const { rerender } = render(field(null));
        const trigger = screen.getByRole("combobox");

        rerender(field("a"));
        rerender(field(null));

        expect(trigger.textContent).toBe("Busque");
        expect(warn).not.toHaveBeenCalled();
    });
});

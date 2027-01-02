// @vitest-environment jsdom
import { pickClientDictionary } from "@repo/internationalization/clientDictionary";
import { getBrand } from "@repo/next-config/brand";
import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** `geist/font` relies on the Next font transform, which this runner does not apply. */
vi.mock("@repo/design-system/lib/fonts", () => ({ fonts: "" }));
vi.mock("@repo/design-system/providers/theme", () => ({
    ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const { reportMock } = vi.hoisted(() => ({ reportMock: vi.fn() }));
vi.mock("@/shared/lib/reportClientError", () => ({
    reportClientError: reportMock,
}));

const fetchMock = vi.fn();
const spanish = pickClientDictionary("web", "es");
const title = spanish.dictionary.apps.web.pages.error.title;

async function renderGlobalError() {
    const { default: GlobalError } = await import("@/app/global-error");
    const error = new Error("boom") as unknown as ComponentProps<
        typeof GlobalError
    >["error"];
    render(<GlobalError error={error} reset={vi.fn()} />);
}

beforeEach(() => {
    // A fresh registry: the layout that would have sent the texts never rendered.
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    // biome-ignore lint/suspicious/noDocumentCookie: the dictionary reads this exact cookie
    document.cookie = "x-locale=es; path=/";
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("global error without registered texts", () => {
    it("fetches the texts of the active locale", async () => {
        fetchMock.mockResolvedValue(Response.json(spanish));

        await renderGlobalError();

        expect(await screen.findByText(title)).toBeDefined();
        expect(fetchMock).toHaveBeenCalledWith("/api/dictionary/web/es");
    });

    it("keeps the status and a way home when the request fails", async () => {
        fetchMock.mockRejectedValue(new TypeError("offline"));

        await renderGlobalError();

        expect(screen.getByRole("heading").textContent).toBe("500");
        expect(screen.getByRole("link").textContent).toBe(getBrand().name);
    });

    it("keeps the product name out of browser translation", async () => {
        fetchMock.mockRejectedValue(new TypeError("offline"));

        await renderGlobalError();

        expect(screen.getByRole("link").getAttribute("translate")).toBe("no");
    });
});

describe("global error report", () => {
    it("hands the error it received to the reporter", async () => {
        fetchMock.mockResolvedValue(Response.json(spanish));
        reportMock.mockReset();

        await renderGlobalError();

        expect(reportMock).toHaveBeenCalledWith(
            expect.objectContaining({ message: "boom" })
        );
    });
});

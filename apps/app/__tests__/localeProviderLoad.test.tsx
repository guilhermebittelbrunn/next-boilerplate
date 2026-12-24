import { pickClientDictionary } from "@repo/internationalization/clientDictionary";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "es" }),
}));

const fetchMock = vi.fn();

beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("locale provider with a segment whose texts are missing", () => {
    it("fetches them and switches the context once they arrive", async () => {
        fetchMock.mockResolvedValue(
            Response.json(pickClientDictionary("app", "es"))
        );
        const { LocaleProvider, useDictionary } = await import(
            "@repo/internationalization/client"
        );
        const Probe = () => <p>{useDictionary().locale}</p>;

        render(
            <LocaleProvider
                app="app"
                clientDictionary={pickClientDictionary("app", "pt-br")}
            >
                <Probe />
            </LocaleProvider>
        );

        expect(screen.getByText("pt-br")).toBeTruthy();
        expect(await screen.findByText("es")).toBeTruthy();
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            "/api/dictionary/app/es"
        );
    });
});

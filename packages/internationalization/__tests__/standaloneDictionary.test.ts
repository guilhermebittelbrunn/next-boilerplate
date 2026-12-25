import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useStandaloneDictionary } from "../client";
import { registerAllDictionaries } from "../testing/registerDictionaries";

vi.mock("next/navigation", () => ({
    useParams: () => ({}),
}));

describe("useStandaloneDictionary no servidor", () => {
    it("devolve null mesmo com textos registrados por outra requisição", () => {
        registerAllDictionaries("app");

        function Probe() {
            const { locale, dictionary } = useStandaloneDictionary("app");
            return createElement("p", null, `${locale}|${dictionary === null}`);
        }

        expect(renderToString(createElement(Probe))).toContain("pt-br|true");
    });
});

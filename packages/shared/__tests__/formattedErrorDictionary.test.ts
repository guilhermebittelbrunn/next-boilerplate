import { pickClientDictionary } from "@repo/internationalization/clientDictionary";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Shared = typeof import("../utils/helpers/formattedError");
type Registry = typeof import("@repo/internationalization/registry");

let FormattedError: Shared["default"];
let registry: Registry;

function register(locale: "pt-br" | "en" | "es") {
    const { dictionary } = pickClientDictionary("app", locale);
    registry.registerDictionary(locale, dictionary);
    return dictionary.packages.utils.error.unexpected;
}

beforeEach(async () => {
    vi.resetModules();
    registry = await import("@repo/internationalization/registry");
    FormattedError = (await import("../utils/helpers/formattedError.js"))
        .default;
});

describe("FormattedError and the registered dictionaries", () => {
    it("speaks the requested locale", () => {
        register("pt-br");
        const english = register("en");

        expect(new FormattedError(null, "en").message).toBe(english);
    });

    it("speaks a registered locale when the requested one is missing", () => {
        const spanish = register("es");

        expect(new FormattedError(null, "en").message).toBe(spanish);
    });

    it("answers a fixed message with nothing registered, as in the proxy and the API", () => {
        expect(new FormattedError(null, "en").message).toBe(
            "Um erro inesperado aconteceu"
        );
    });
});

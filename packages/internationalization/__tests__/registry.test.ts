import { beforeEach, describe, expect, it, vi } from "vitest";
import { pickClientDictionary } from "../clientDictionary";

type Registry = typeof import("../registry");

let registry: Registry;

const en = pickClientDictionary("app", "en").dictionary;
const es = pickClientDictionary("app", "es").dictionary;

beforeEach(async () => {
    vi.resetModules();
    registry = await import("../registry.js");
});

describe("client dictionary registry", () => {
    it("has nothing to read before a registration", () => {
        expect(registry.readDictionary("en")).toBeUndefined();
    });

    it("answers the requested locale, else a registered one", () => {
        registry.registerDictionary("es", es);
        registry.registerDictionary("en", en);

        expect(registry.readDictionary("en")).toBe(en);
        expect(registry.readDictionary("pt-br")).toBe(en);
    });

    it("keeps the first object, so memoized readers stay stable", () => {
        registry.registerDictionary("en", en);
        registry.registerDictionary("en", es);

        expect(registry.readDictionary("en")).toBe(en);
    });
});

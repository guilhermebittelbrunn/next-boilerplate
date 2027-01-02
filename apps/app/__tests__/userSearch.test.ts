import { describe, expect, it } from "vitest";
import { completeEmailOf, matchesUserSearch } from "@/shared/lib/userSearch";

describe("completeEmailOf", () => {
    it.each([
        ["ana@example.com", "ana@example.com"],
        ["  Ana.Souza+qa@Sub.Example.COM  ", "ana.souza+qa@sub.example.com"],
    ])("reads %j as a whole address", (term, email) => {
        expect(completeEmailOf(term)).toBe(email);
    });

    it.each([
        "",
        "ana",
        "ana@",
        "ana@example",
        "ana@example.c",
        "@example.com",
        "ana souza@example.com",
    ])("does not send %j to the server", (term) => {
        expect(completeEmailOf(term)).toBeUndefined();
    });
});

describe("matchesUserSearch", () => {
    const row = { displayName: "Ana Souza", email: "ana@example.com" };

    it("matches part of the name or the email, ignoring case and outer spaces", () => {
        expect(matchesUserSearch(row, " SOUZA ")).toBe(true);
        expect(matchesUserSearch(row, "@Example")).toBe(true);
        expect(matchesUserSearch(row, "bruno")).toBe(false);
    });

    it("matches everyone without a term, even a row with neither field", () => {
        expect(matchesUserSearch({ displayName: null }, "  ")).toBe(true);
    });
});

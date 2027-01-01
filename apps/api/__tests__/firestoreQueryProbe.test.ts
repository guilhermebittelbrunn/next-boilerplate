import ts from "typescript";
import { describe, expect, it } from "vitest";
import { argumentSets } from "./firestoreQueryProbe";

function argumentsFor(signature: string) {
    const source = ts.createSourceFile(
        "sample.ts",
        `function sample(${signature}) {}`,
        ts.ScriptTarget.Latest,
        true
    );
    const [declaration] = source.statements as unknown as [
        ts.FunctionDeclaration,
    ];
    return argumentSets(declaration.parameters);
}

describe("arguments the sweep calls a repository method with", () => {
    it("calls once when nothing is optional", () => {
        expect(
            argumentsFor("id: string, limit: number, ids: readonly string[]")
        ).toEqual([["sample", 10, ["sample"]]]);
    });

    it.each([
        ["an optional parameter", "status?: string", "sample", undefined],
        ["a nullable parameter", "status: string | null", "sample", null],
        ["a boolean", "archived: boolean", true, false],
    ])("calls with and without %s", (_, signature, given, bare) => {
        expect(argumentsFor(signature)).toEqual([[given], [bare]]);
    });

    it("leaves out the optional properties of an object", () => {
        expect(
            argumentsFor("filter: { userId: string; status?: string }")
        ).toEqual([
            [{ userId: "sample", status: "sample" }],
            [{ userId: "sample", status: undefined }],
        ]);
    });

    it("keeps the default of a parameter that has one", () => {
        expect(argumentsFor("now = new Date()")).toEqual([[undefined]]);
    });

    it("builds the types the repositories take", () => {
        expect(argumentsFor("at: Date, page: PageRequest")).toEqual([
            [expect.any(Date), { limit: 10, cursorId: null }],
        ]);
    });

    it("answers an empty object for a type it cannot read", () => {
        expect(argumentsFor("query: ListQuery, data")).toEqual([[{}, {}]]);
    });
});

import { rmSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { parseAnswers, validateAnswers } from "../crud/answers";
import { findNameConflicts } from "../crud/usedNames";
import { unusedFixture } from "./fixture";
import { repoCopy } from "./repoCopy";

const root = repoCopy();
afterAll(() => rmSync(root, { recursive: true, force: true }));

const resource = (singular: string, plural: string) =>
    validateAnswers({
        singular,
        plural,
        fields: [{ name: "title", type: "text", required: true }],
    });

describe("names already in use", () => {
    it.each([
        ["entity", "entities"],
        ["user", "users"],
        ["file", "files"],
        ["price", "pricing"],
        ["organization", "organizations"],
        ["purchaseRefund", "purchaseRefunds"],
    ])("refuses %s / %s", (singular, plural) => {
        expect(findNameConflicts(root, resource(singular, plural))).not.toEqual(
            []
        );
    });

    it("says where the name is taken", () => {
        expect(findNameConflicts(root, resource("entity", "things"))).toContain(
            '"entity" is already in use: packages/sdk/src/client/index.ts (Client.entity)'
        );
    });

    it.each(["product", "category"] as const)("accepts %s", (name) => {
        expect(
            findNameConflicts(root, parseAnswers(unusedFixture(name)))
        ).toEqual([]);
    });

    it("refuses an existing destination and a repeated panel title", () => {
        const taken = parseAnswers(
            unusedFixture("product").replace('"SampleProdutos"', '"Entidades"')
        );

        expect(
            findNameConflicts(root, taken, ["firestore.indexes.json"])
        ).toEqual([
            "firestore.indexes.json already exists",
            'labels.pt-br.plural: "Entidades" is already a panel title',
        ]);
    });
});

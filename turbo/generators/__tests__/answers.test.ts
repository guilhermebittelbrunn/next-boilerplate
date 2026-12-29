import { describe, expect, it } from "vitest";
import { AnswersError, parseAnswers, validateAnswers } from "../crud/answers";
import { fixture } from "./fixture";

const TITLE = { name: "title", type: "text", required: true };

const answers = (overrides: object = {}) => ({
    singular: "product",
    plural: "products",
    fields: [TITLE],
    ...overrides,
});

const problemsOf = (data: unknown): string => {
    try {
        validateAnswers(data);
    } catch (error) {
        return (error as AnswersError).message;
    }
    return "";
};

describe("answers", () => {
    it("accepts every field type", () => {
        const resource = parseAnswers(fixture("product"));

        expect(resource.fields.map((field) => field.type)).toEqual([
            "text",
            "textarea",
            "number",
            "date",
            "select",
            "switch",
        ]);
        expect(resource.primaryField).toBe("name");
        expect(resource.missingLabels).toEqual({
            "pt-br": [],
            en: [],
            es: [],
        });
    });

    it("fills a missing label with the identifier and reports it", () => {
        const resource = validateAnswers(answers());

        expect(resource.labels.es.plural).toBe("Products");
        expect(resource.fields[0].labels.es).toBe("Title");
        expect(resource.missingLabels.es).toEqual([
            "labels.singular",
            "labels.plural",
            "fields.title",
        ]);
    });

    it.each(["Product", "sales-order", "2x", "class"])(
        "refuses %s as a name",
        (singular) => {
            expect(problemsOf(answers({ singular }))).toContain("singular");
        }
    );

    it("refuses a plural equal to the singular", () => {
        expect(problemsOf(answers({ plural: "product" }))).toContain(
            "must differ"
        );
    });

    it.each([
        ["unknown key", { ...TITLE, requred: true }],
        ["type must be", { name: "size", type: "file" }],
        ["needs 1 to 50", { name: "status", type: "select" }],
        ['does not take "required"', { ...TITLE, type: "switch" }],
        ["is reserved", { name: "id", type: "text" }],
        ["is reserved", { name: "createdAt", type: "date" }],
        ["is reserved", { name: "organizationId", type: "text" }],
        ["is reserved", { name: "root", type: "text" }],
        ["is reserved", { name: "actions", type: "text" }],
        ["is reserved", { name: "constructor", type: "text" }],
        ["is reserved", { name: "toString", type: "text" }],
    ])("refuses a field: %s", (message, field) => {
        expect(problemsOf(answers({ fields: [TITLE, field] }))).toContain(
            message
        );
    });

    it("lists every problem at once", () => {
        const problems = problemsOf(
            answers({
                fields: [
                    {
                        name: "status",
                        type: "select",
                        options: [{ value: "onSale" }, { value: "onSale" }],
                    },
                    { name: "status", type: "number" },
                ],
            })
        );

        expect(problems).toContain('"onSale" is repeated');
        expect(problems).toContain("repeated name");
        expect(problems).toContain("required text field");
    });

    it("refuses invalid JSON", () => {
        expect(() => parseAnswers("{")).toThrow(AnswersError);
    });
});

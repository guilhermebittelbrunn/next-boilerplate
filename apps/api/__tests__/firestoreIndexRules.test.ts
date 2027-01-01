import { describe, expect, it } from "vitest";
import {
    type CompositeIndex,
    type DeclaredIndexes,
    type Direction,
    type Filter,
    isOrdered,
    needOf,
    type StructuredQuery,
    serves,
    verdictOf,
} from "./firestoreIndexRules";

const where = (fieldPath: string, op = "EQUAL"): Filter => ({
    fieldFilter: { field: { fieldPath }, op },
});

const by = (fieldPath: string, direction: Direction = "ASCENDING") => ({
    field: { fieldPath },
    direction,
});

function query(
    filters: Filter[],
    orderBy: StructuredQuery["orderBy"] = [],
    allDescendants = false
): StructuredQuery {
    return {
        from: [{ collectionId: "item", allDescendants }],
        where: filters.length
            ? { compositeFilter: { op: "AND", filters } }
            : undefined,
        orderBy,
    };
}

const index = (...fields: CompositeIndex["fields"]): CompositeIndex => ({
    collectionGroup: "item",
    queryScope: "COLLECTION",
    fields,
});
const asc = (fieldPath: string) => ({
    fieldPath,
    order: "ASCENDING" as const,
});
const desc = (fieldPath: string) => ({
    fieldPath,
    order: "DESCENDING" as const,
});
const contains = (fieldPath: string) => ({
    fieldPath,
    arrayConfig: "CONTAINS" as const,
});

const kindOf = (
    structured: StructuredQuery,
    declared: DeclaredIndexes = { indexes: [] }
) => verdictOf(needOf(structured), declared).kind;

describe("which query needs a composite index", () => {
    it.each([
        ["no filter and no order", query([])],
        ["one equality", query([where("a")])],
        [
            "one range",
            query([
                where("a", "GREATER_THAN"),
                where("a", "LESS_THAN_OR_EQUAL"),
            ]),
        ],
        ["one order", query([], [by("a", "DESCENDING")])],
        ["a lone array-contains", query([where("a", "ARRAY_CONTAINS")])],
        ["an equality ordered by id", query([where("a")], [by("__name__")])],
    ])("leaves %s to the automatic indexes", (_, structured) => {
        expect(kindOf(structured)).toBe("automatic");
    });

    it.each([
        ["two equalities", query([where("a"), where("b")])],
        ["an equality and an order", query([where("a")], [by("b")])],
        ["a null check and an `in`", query([where("a", "IN"), where("b")])],
        [
            "an array-contains and an equality",
            query([where("a", "ARRAY_CONTAINS"), where("b")]),
        ],
        [
            "an order with the id running the other way",
            query([], [by("a"), by("__name__", "DESCENDING")]),
        ],
        [
            "an array-contains with the id descending",
            query(
                [where("a", "ARRAY_CONTAINS")],
                [by("__name__", "DESCENDING")]
            ),
        ],
    ])("asks for one on %s", (_, structured) => {
        expect(kindOf(structured)).toBe("missing-composite");
    });

    it("counts a null check as an equality", () => {
        const need = needOf(
            query([
                { unaryFilter: { field: { fieldPath: "a" }, op: "IS_NULL" } },
            ])
        );

        expect(need.prefix).toBe(1);
    });

    it("orders the unordered inequality fields by path, after the written ones", () => {
        const need = needOf(
            query(
                [where("c", "GREATER_THAN"), where("b", "NOT_EQUAL")],
                [by("d", "DESCENDING")]
            )
        );

        expect(need.index.fields).toEqual([desc("d"), desc("b"), desc("c")]);
        expect(need.nameDirection).toBe("DESCENDING");
    });

    it("treats an `in` on an ordered field as part of the order", () => {
        const need = needOf(query([where("a", "IN")], [by("a")]));

        expect(need.prefix).toBe(0);
        expect(need.index.fields).toEqual([asc("a")]);
    });

    it("writes `__name__` in the block only when its direction is not implied", () => {
        const verdict = verdictOf(
            needOf(query([], [by("a"), by("__name__", "DESCENDING")])),
            { indexes: [] }
        );

        expect(verdict).toEqual({
            kind: "missing-composite",
            index: index(asc("a"), desc("__name__")),
        });
    });

    it.each<[string, Partial<StructuredQuery>]>([
        ["an OR", { where: { compositeFilter: { op: "OR", filters: [] } } }],
        ["an unknown operator", { where: where("a", "SOUNDS_LIKE") }],
        ["an unknown kind of filter", { where: {} }],
        ["a vector search", { findNearest: {} }],
        ["a sum or an average", { aggregatesField: true }],
    ])("refuses to guess on %s", (_, extra) => {
        expect(() => needOf({ ...query([where("b")]), ...extra })).toThrow(
            "cannot read"
        );
    });

    it.each([
        ["equalities alone", query([where("a"), where("b")]), false],
        [
            "an array-contains and an equality",
            query([where("a", "ARRAY_CONTAINS"), where("b")]),
            false,
        ],
        ["an order", query([where("a")], [by("b")]), true],
        ["a range", query([where("a"), where("b", "NOT_EQUAL")]), true],
    ])("tells whether %s sorts or takes a range", (_, structured, ordered) => {
        expect(isOrdered(needOf(structured))).toBe(ordered);
    });
});

describe("which declared index serves a query", () => {
    const need = needOf(
        query([where("a"), where("b")], [by("c", "DESCENDING")])
    );

    it.each([
        ["the same fields", index(asc("a"), asc("b"), desc("c"))],
        ["the equalities swapped", index(desc("b"), asc("a"), desc("c"))],
    ])("accepts %s", (_, declared) => {
        expect(serves(declared, need)).toBe(true);
    });

    it.each([
        ["the order reversed", index(asc("a"), asc("b"), asc("c"))],
        ["a field too many", index(asc("a"), asc("b"), desc("c"), asc("d"))],
        ["an array where an equality is", index(contains("a"), desc("c"))],
        [
            "the order before the equalities",
            index(desc("c"), asc("a"), asc("b")),
        ],
        [
            "another collection",
            {
                ...index(asc("a"), asc("b"), desc("c")),
                collectionGroup: "other",
            },
        ],
    ])("rejects %s", (_, declared) => {
        expect(serves(declared, need)).toBe(false);
    });
});

describe("single field overrides", () => {
    const off: DeclaredIndexes = {
        indexes: [],
        fieldOverrides: [
            { collectionGroup: "item", fieldPath: "a", indexes: [] },
        ],
    };

    it("flags a field whose automatic indexes were turned off", () => {
        expect(kindOf(query([where("a")]), off)).toBe("missing-single-field");
    });

    it("accepts the direction the override keeps", () => {
        const declared: DeclaredIndexes = {
            indexes: [],
            fieldOverrides: [
                {
                    collectionGroup: "item",
                    fieldPath: "a",
                    indexes: [{ queryScope: "COLLECTION", order: "ASCENDING" }],
                },
            ],
        };

        expect(kindOf(query([where("a")]), declared)).toBe("automatic");
        expect(kindOf(query([], [by("a", "DESCENDING")]), declared)).toBe(
            "missing-single-field"
        );
    });

    it("asks for an override on a single field collection group query", () => {
        expect(kindOf(query([where("a")], [], true))).toBe(
            "missing-single-field"
        );
    });
});

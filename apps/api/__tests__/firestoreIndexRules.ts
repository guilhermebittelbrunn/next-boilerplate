export type Direction = "ASCENDING" | "DESCENDING";
export type QueryScope = "COLLECTION" | "COLLECTION_GROUP";
export type IndexField = {
    fieldPath: string;
    order?: Direction;
    arrayConfig?: "CONTAINS";
};
export type CompositeIndex = {
    collectionGroup: string;
    queryScope: QueryScope;
    fields: IndexField[];
};
export type FieldOverride = {
    collectionGroup: string;
    fieldPath: string;
    indexes: {
        queryScope: QueryScope;
        order?: Direction;
        arrayConfig?: "CONTAINS";
    }[];
};
export type DeclaredIndexes = {
    indexes: CompositeIndex[];
    fieldOverrides?: FieldOverride[];
};

type FieldReference = { fieldPath: string };
export type Filter = {
    compositeFilter?: { op: string; filters: Filter[] };
    fieldFilter?: { field: FieldReference; op: string };
    unaryFilter?: { field: FieldReference; op: string };
};
/** The part of the wire format's `StructuredQuery` that decides which index serves it. */
export type StructuredQuery = {
    from: { collectionId: string; allDescendants?: boolean }[];
    where?: Filter;
    orderBy?: { field: FieldReference; direction: Direction }[];
    findNearest?: unknown;
    /** Added by the probe: a `sum` or an `avg` also depends on the field it reads. */
    aggregatesField?: boolean;
};

export type Need = {
    index: CompositeIndex;
    /** How many of the leading fields are equalities or `array-contains`, in any order. */
    prefix: number;
    nameDirection: Direction;
};

export type Verdict =
    | { kind: "automatic" }
    | { kind: "composite"; index: CompositeIndex }
    | { kind: "missing-composite"; index: CompositeIndex }
    | { kind: "missing-single-field"; index: CompositeIndex };

const NAME = "__name__";
const EQUALITY = new Set(["EQUAL", "IN", "IS_NULL", "IS_NAN"]);
const CONTAINS = new Set(["ARRAY_CONTAINS", "ARRAY_CONTAINS_ANY"]);
const INEQUALITY = new Set([
    "LESS_THAN",
    "LESS_THAN_OR_EQUAL",
    "GREATER_THAN",
    "GREATER_THAN_OR_EQUAL",
    "NOT_EQUAL",
    "NOT_IN",
    "IS_NOT_NULL",
    "IS_NOT_NAN",
]);

function leafFilters(filter?: Filter): { fieldPath: string; op: string }[] {
    if (!filter) {
        return [];
    }
    if (filter.compositeFilter) {
        if (filter.compositeFilter.op !== "AND") {
            throw new Error(
                `the rule cannot read a ${filter.compositeFilter.op} filter`
            );
        }
        return filter.compositeFilter.filters.flatMap(leafFilters);
    }
    const leaf = filter.fieldFilter ?? filter.unaryFilter;
    if (!leaf) {
        throw new Error("the rule cannot read an unknown kind of filter");
    }
    return [{ fieldPath: leaf.field.fieldPath, op: leaf.op }];
}

export function needOf(query: StructuredQuery): Need {
    if (query.findNearest) {
        throw new Error("the rule cannot read a vector search");
    }
    if (query.aggregatesField) {
        throw new Error("the rule cannot read a sum or an average");
    }

    const prefixFields = new Map<string, IndexField>();
    const inequalities = new Set<string>();
    for (const { fieldPath, op } of leafFilters(query.where)) {
        if (EQUALITY.has(op)) {
            prefixFields.set(fieldPath, { fieldPath, order: "ASCENDING" });
        } else if (CONTAINS.has(op)) {
            prefixFields.set(fieldPath, { fieldPath, arrayConfig: "CONTAINS" });
        } else if (INEQUALITY.has(op)) {
            inequalities.add(fieldPath);
        } else {
            throw new Error(`the rule cannot read the operator ${op}`);
        }
    }

    const explicit = query.orderBy ?? [];
    const lastDirection = explicit.at(-1)?.direction ?? "ASCENDING";
    const orders: IndexField[] = explicit
        .filter(({ field }) => field.fieldPath !== NAME)
        .map(({ field, direction }) => ({
            fieldPath: field.fieldPath,
            order: direction,
        }));
    // Firestore appends the unordered inequality fields to the ordering, by field path.
    for (const fieldPath of [...inequalities].sort()) {
        if (
            fieldPath !== NAME &&
            !orders.some((order) => order.fieldPath === fieldPath)
        ) {
            orders.push({ fieldPath, order: lastDirection });
        }
    }
    for (const fieldPath of [NAME, ...orders.map((order) => order.fieldPath)]) {
        prefixFields.delete(fieldPath);
    }
    const nameDirection =
        explicit.find(({ field }) => field.fieldPath === NAME)?.direction ??
        orders.at(-1)?.order ??
        lastDirection;

    const [{ collectionId, allDescendants }] = query.from;
    return {
        index: {
            collectionGroup: collectionId,
            queryScope: allDescendants ? "COLLECTION_GROUP" : "COLLECTION",
            fields: [...prefixFields.values(), ...orders],
        },
        prefix: prefixFields.size,
        nameDirection,
    };
}

const withoutName = (fields: IndexField[]) =>
    fields.filter((field) => field.fieldPath !== NAME);

/** Whether the query sorts or takes a range, which merging single field indexes cannot serve. */
export const isOrdered = ({ index, prefix }: Need) =>
    prefix < index.fields.length;

/** Firestore gives `__name__` the direction of the last ordered field unless it is written. */
const nameDirectionOf = (fields: IndexField[]): Direction =>
    fields.find((field) => field.fieldPath === NAME)?.order ??
    fields.filter((field) => field.order).at(-1)?.order ??
    "ASCENDING";

export function serves(index: CompositeIndex, need: Need): boolean {
    const declared = withoutName(index.fields);
    const wanted = withoutName(need.index.fields);
    if (
        index.collectionGroup !== need.index.collectionGroup ||
        index.queryScope !== need.index.queryScope ||
        declared.length !== wanted.length ||
        nameDirectionOf(index.fields) !== need.nameDirection
    ) {
        return false;
    }

    const prefix = declared.slice(0, need.prefix);
    return wanted.every((field, position) => {
        if (position < need.prefix) {
            return prefix.some(
                (candidate) =>
                    candidate.fieldPath === field.fieldPath &&
                    candidate.arrayConfig === field.arrayConfig
            );
        }
        return (
            declared[position].fieldPath === field.fieldPath &&
            declared[position].order === field.order
        );
    });
}

/** `fieldOverrides` replaces the automatic indexes of a field with exactly the ones it lists. */
function hasSingleFieldIndex(need: Need, overrides: FieldOverride[]): boolean {
    const { collectionGroup, queryScope, fields } = need.index;
    const [field] = fields;
    const override = overrides.find(
        (candidate) =>
            candidate.collectionGroup === collectionGroup &&
            candidate.fieldPath === field.fieldPath
    );
    if (!override) {
        // Collection group indexes are never automatic.
        return queryScope === "COLLECTION";
    }
    return override.indexes.some(
        (index) =>
            index.queryScope === queryScope &&
            (field.arrayConfig
                ? index.arrayConfig === field.arrayConfig
                : Boolean(index.order) &&
                  (need.prefix === 1 || index.order === field.order))
    );
}

export function verdictOf(need: Need, declared: DeclaredIndexes): Verdict {
    const { fields } = need.index;
    if (fields.length === 0) {
        return { kind: "automatic" };
    }

    if (fields.length === 1) {
        const [field] = fields;
        // An equality is served by either direction of the automatic index, so only an
        // ordering or an `array-contains` can disagree with the direction of `__name__`.
        const agrees = field.arrayConfig
            ? need.nameDirection === "ASCENDING"
            : need.prefix === 1 || need.nameDirection === field.order;
        if (agrees) {
            return hasSingleFieldIndex(need, declared.fieldOverrides ?? [])
                ? { kind: "automatic" }
                : { kind: "missing-single-field", index: need.index };
        }
    }

    const index = declared.indexes.find((candidate) => serves(candidate, need));
    if (index) {
        return { kind: "composite", index };
    }

    const nameIsImplied = nameDirectionOf(fields) === need.nameDirection;
    return {
        kind: "missing-composite",
        index: nameIsImplied
            ? need.index
            : {
                  ...need.index,
                  fields: [
                      ...fields,
                      { fieldPath: NAME, order: need.nameDirection },
                  ],
              },
    };
}

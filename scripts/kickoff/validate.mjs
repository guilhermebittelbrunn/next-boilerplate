const MAX_ISSUES = 20;
const MAX_VALUE_CHARS = 40;

const typeOf = (value) => {
    if (Array.isArray(value)) {
        return "array";
    }
    if (value === null) {
        return "null";
    }
    if (Number.isInteger(value)) {
        return "integer";
    }
    return typeof value;
};

const matchesType = (expected, value) =>
    expected === "number"
        ? typeof value === "number"
        : typeOf(value) === expected;

const shown = (value) =>
    String(JSON.stringify(value)).slice(0, MAX_VALUE_CHARS);

const join = (path, key) => (path ? `${path}.${key}` : String(key));

const checkScalar = (schema, value, report) => {
    if ("const" in schema && value !== schema.const) {
        report(`esperado ${shown(schema.const)}`);
    }
    if (schema.enum && !schema.enum.includes(value)) {
        report(`valor fora da lista: ${shown(value)}`);
    }
    if (typeof value === "string") {
        if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) {
            report("formato inválido");
        }
        if (schema.maxLength !== undefined && value.length > schema.maxLength) {
            report(`máximo de ${schema.maxLength} caracteres`);
        }
    }
    if (
        typeof value === "number" &&
        schema.minimum !== undefined &&
        value < schema.minimum
    ) {
        report(`mínimo ${schema.minimum}`);
    }
};

const checkArray = (schema, value, path, issues) => {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
        issues.push({ path, message: `mínimo ${schema.minItems}` });
    }
    if (
        schema.uniqueItems &&
        new Set(value.map((item) => JSON.stringify(item))).size !== value.length
    ) {
        issues.push({ path, message: "item repetido" });
    }
    if (schema.items) {
        for (const [index, item] of value.entries()) {
            visit(schema.items, item, join(path, index), issues);
        }
    }
};

const checkObject = (schema, value, path, issues) => {
    for (const key of schema.required ?? []) {
        if (!Object.hasOwn(value, key)) {
            issues.push({
                path: join(path, key),
                message: "campo obrigatório",
            });
        }
    }
    const properties = schema.properties ?? {};
    for (const [key, child] of Object.entries(value)) {
        if (Object.hasOwn(properties, key)) {
            visit(properties[key], child, join(path, key), issues);
        } else if (schema.additionalProperties === false) {
            issues.push({
                path: join(path, key),
                message: "campo desconhecido",
            });
        }
    }
};

function visit(schema, value, path, issues) {
    const report = (message) =>
        issues.push({ path: path || "(raiz)", message });
    if (schema.type && !matchesType(schema.type, value)) {
        report(`esperado ${schema.type}`);
        return;
    }
    checkScalar(schema, value, report);
    if (Array.isArray(value)) {
        checkArray(schema, value, path, issues);
    } else if (typeOf(value) === "object") {
        checkObject(schema, value, path, issues);
    }
}

/**
 * Checks a value against the subset of JSON Schema that kickoff.schema.json uses:
 * type, const, enum, pattern, minimum, maxLength, minItems, uniqueItems, items,
 * required, properties and additionalProperties: false.
 */
export const validateAgainstSchema = (schema, value) => {
    const issues = [];
    visit(schema, value, "", issues);
    return issues.slice(0, MAX_ISSUES);
};

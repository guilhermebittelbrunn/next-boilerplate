import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { FieldPath, type Firestore, Query } from "firebase-admin/firestore";
import ts from "typescript";
import type { StructuredQuery } from "./firestoreIndexRules";

/** The data of a document that exists, or `null` for a missing one. */
export type Documents = (
    collection: string,
    id: string
) => Record<string, unknown> | null;

export const noDocuments: Documents = () => null;

export type Capture = {
    queries: StructuredQuery[];
    /** `file:line:column` of each `where` and `orderBy` called, with the field it got. */
    calls: { site: string; field: string }[];
};

export const FOUND_ID = "doc-1";
const SAMPLE_DATE = new Date();
const INSTANT = { seconds: 1, nanos: 0 };
const MS_PER_SECOND = 1000;
const SOURCE_FILE = /\.tsx?$/;
const CANARY_TIMEOUT_MS = 10_000;
const STACK_LOCATION = /(\/.*):(\d+):(\d+)\)?$/;
const HIDDEN_MODIFIERS = new Set([
    ts.SyntaxKind.PrivateKeyword,
    ts.SyntaxKind.ProtectedKeyword,
    ts.SyntaxKind.StaticKeyword,
]);

let documents = noDocuments;
let capture: Capture = { queries: [], calls: [] };

function encode(value: unknown): Record<string, unknown> {
    if (value === null) {
        return { valueType: "nullValue", nullValue: "NULL_VALUE" };
    }
    if (value instanceof Date) {
        const seconds = Math.floor(value.getTime() / MS_PER_SECOND);
        return {
            valueType: "timestampValue",
            timestampValue: { seconds, nanos: 0 },
        };
    }
    if (typeof value === "number") {
        return { valueType: "integerValue", integerValue: value };
    }
    if (typeof value === "boolean") {
        return { valueType: "booleanValue", booleanValue: value };
    }
    return { valueType: "stringValue", stringValue: String(value) };
}

function documentAt(name: string, data: Record<string, unknown>) {
    const fields = Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, encode(value)])
    );
    return { name, fields, createTime: INSTANT, updateTime: INSTANT };
}

function lookup(name: string) {
    const [collection, id] = name.split("/").slice(-2);
    const data = documents(collection, id);
    return data && documentAt(name, data);
}

type Request = any;

function answer(method: string, request: Request): unknown[] {
    const base = {
        readTime: INSTANT,
        ...(request.newTransaction && { transaction: Buffer.from("tx") }),
    };

    if (method === "batchGetDocuments") {
        return (request.documents as string[]).map((name) => {
            const found = lookup(name);
            return found
                ? { ...base, result: "found", found }
                : { ...base, result: "missing", missing: name };
        });
    }

    const aggregation = request.structuredAggregationQuery;
    const query: StructuredQuery = (aggregation ?? request).structuredQuery;
    const aggregatesField = aggregation?.aggregations.some(
        ({ sum, avg }: Request) => sum || avg
    );
    capture.queries.push(
        aggregatesField ? { ...query, aggregatesField } : query
    );
    const found = lookup(
        `${request.parent}/${query.from[0].collectionId}/${FOUND_ID}`
    );

    if (aggregation) {
        const aggregateFields = Object.fromEntries(
            aggregation.aggregations.map(({ alias }: Request) => [
                alias,
                encode(found ? 1 : 0),
            ])
        );
        return [{ ...base, result: { aggregateFields } }];
    }
    return [found ? { ...base, document: found } : base];
}

function recordCalls(method: "where" | "orderBy") {
    const original = Query.prototype[method] as (...args: unknown[]) => Query;
    Query.prototype[method] = function (this: Query, ...args: unknown[]) {
        const caller = new Error("caller").stack?.split("\n")[2] ?? "";
        const [, file, line, column] = caller.match(STACK_LOCATION) ?? [];
        const [field] = args;
        capture.calls.push({
            site: `${file}:${line}:${column}`,
            field:
                field instanceof FieldPath
                    ? (field as unknown as { formattedName: string })
                          .formattedName
                    : String(field),
        });
        return original.apply(this, args);
    } as never;
}

/**
 * Replaces the transport of a real client, so every query is read as it would reach the
 * server. Both methods are private to the SDK, hence the checks and the canary.
 */
export async function installProbe(db: Firestore): Promise<void> {
    const transport = db as unknown as {
        requestStream: (...args: Request[]) => Promise<PassThrough>;
        request: (method: string, request: Request) => Promise<unknown>;
    };
    if (
        typeof transport.requestStream !== "function" ||
        typeof transport.request !== "function"
    ) {
        throw new Error(
            "The Firestore client no longer has `requestStream` and `request`: the SDK changed and the index probe has to be updated."
        );
    }

    transport.requestStream = (method, _bidirectional, request) => {
        const stream = new PassThrough({ objectMode: true });
        for (const response of answer(method, request)) {
            stream.write(response);
        }
        stream.end();
        return Promise.resolve(stream);
    };
    transport.request = (method, request) =>
        Promise.resolve(
            method === "rollback"
                ? {}
                : {
                      commitTime: INSTANT,
                      writeResults: (request.writes ?? []).map(() => ({
                          updateTime: INSTANT,
                      })),
                  }
        );
    recordCalls("where");
    recordCalls("orderBy");

    let timer: NodeJS.Timeout | undefined;
    const { queries } = await record(noDocuments, () =>
        Promise.race([
            db.collection("canary").where("field", "==", 1).get(),
            new Promise((resolve) => {
                timer = setTimeout(resolve, CANARY_TIMEOUT_MS);
            }),
        ])
    );
    clearTimeout(timer);
    if (queries.length === 0) {
        throw new Error(
            "A query did not go through `requestStream`: the SDK changed and the index probe has to be updated."
        );
    }
}

/** Runs `call` against the given documents. Its failure is not the probe's concern. */
export async function record(
    fixture: Documents,
    call: () => unknown
): Promise<Capture> {
    documents = fixture;
    capture = { queries: [], calls: [] };
    try {
        await call();
    } catch {
        // Sample arguments fail many methods; what counts is which queries went out.
    }
    return capture;
}

export type SourceMethod = {
    parameters: readonly ts.ParameterDeclaration[];
};

export type Sources = {
    /** Every `where` and `orderBy` call, keyed like `Capture.calls`. */
    sites: Map<string, string>;
    /** Public methods, keyed by `ClassName.method`. */
    methods: Map<string, SourceMethod>;
};

export function readSources(root: string, folders: string[]): Sources {
    const sources: Sources = { sites: new Map(), methods: new Map() };

    for (const folder of folders) {
        const entries = readdirSync(join(root, folder), {
            recursive: true,
            encoding: "utf8",
        });
        for (const entry of entries.filter((name) => SOURCE_FILE.test(name))) {
            const file = join(root, folder, entry);
            const source = ts.createSourceFile(
                file,
                readFileSync(file, "utf8"),
                ts.ScriptTarget.Latest,
                true
            );
            visit(source, source, root, sources);
        }
    }
    return sources;
}

function visit(
    node: ts.Node,
    source: ts.SourceFile,
    root: string,
    sources: Sources
): void {
    if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ["where", "orderBy"].includes(node.expression.name.text)
    ) {
        const { line, character } = source.getLineAndCharacterOfPosition(
            node.expression.name.getStart()
        );
        const text = `${node.expression.name.text}(${node.arguments
            .map((argument) => argument.getText())
            .join(", ")})`;
        sources.sites.set(
            `${source.fileName}:${line + 1}:${character + 1}`,
            `${source.fileName.slice(root.length + 1)}:${line + 1}  ${text}`
        );
    }

    if (ts.isClassDeclaration(node) && node.name) {
        for (const member of node.members) {
            const hidden =
                ts.canHaveModifiers(member) &&
                ts
                    .getModifiers(member)
                    ?.some(({ kind }) => HIDDEN_MODIFIERS.has(kind));
            if (ts.isMethodDeclaration(member) && !hidden) {
                sources.methods.set(
                    `${node.name.text}.${member.name.getText()}`,
                    { parameters: member.parameters }
                );
            }
        }
    }

    ts.forEachChild(node, (child) => visit(child, source, root, sources));
}

/**
 * Values of the written types, with everything optional given and then left out: a filter
 * that is not applied can need another index. They only have to get the method as far as
 * its query.
 */
export function argumentSets(
    parameters: readonly ts.ParameterDeclaration[]
): unknown[][] {
    const given = parameters.map((parameter) => argumentFor(parameter, false));
    const bare = parameters.map((parameter) => argumentFor(parameter, true));
    return JSON.stringify(given) === JSON.stringify(bare)
        ? [given]
        : [given, bare];
}

function argumentFor(
    { type, initializer, questionToken }: ts.ParameterDeclaration,
    bare: boolean
): unknown {
    // A default is a better value than anything made up from the type.
    return initializer || (bare && questionToken)
        ? undefined
        : sampleOf(type, bare);
}

function sampleOf(type: ts.TypeNode | undefined, bare: boolean): unknown {
    if (!type) {
        return {};
    }
    switch (type.kind) {
        case ts.SyntaxKind.StringKeyword:
            return "sample";
        case ts.SyntaxKind.NumberKeyword:
            return 10;
        case ts.SyntaxKind.BooleanKeyword:
            return !bare;
        default:
    }
    if (ts.isTypeLiteralNode(type)) {
        return Object.fromEntries(
            type.members
                .filter(ts.isPropertySignature)
                .map((member) => [
                    member.name.getText(),
                    bare && member.questionToken
                        ? undefined
                        : sampleOf(member.type, bare),
                ])
        );
    }
    if (ts.isArrayTypeNode(type)) {
        return [sampleOf(type.elementType, bare)];
    }
    if (ts.isTypeOperatorNode(type)) {
        return sampleOf(type.type, bare);
    }
    if (ts.isUnionTypeNode(type)) {
        const written = type.types.filter(
            (member) => member.getText() !== "null"
        );
        return bare && written.length < type.types.length
            ? null
            : sampleOf(written[0], bare);
    }
    if (ts.isTypeReferenceNode(type)) {
        const name = type.typeName.getText();
        if (name === "Date") {
            return SAMPLE_DATE;
        }
        if (name === "PageRequest") {
            return { limit: 10, cursorId: null };
        }
    }
    return {};
}

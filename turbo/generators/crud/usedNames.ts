import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import type { Resource } from "./answers";
import {
    dig,
    findVariable,
    parseSource,
    propertyName,
    returnedValue,
} from "./insert";
import { pascalCase } from "./names";
import { REGISTERED_FILES } from "./registrations";

const CLIENT_BASE = "packages/sdk/src/client/base.ts";
const SDK_TYPES = "packages/sdk/src/types";
const API_ROUTES = "apps/api/app/(routes)";
const WEB_PAGES = "apps/web/app/[locale]";
const REPOSITORIES = "apps/api/(shared)/repositories";
const ERASURE = "apps/api/(shared)/lib/account-erasure.ts";
const ACCOUNT_PAGE =
    "packages/internationalization/translations/apps/app/pages/common/account.ts";

const COLLECTION = /(?:super\(\s*db,\s*|_(?:TABLE|COLLECTION) = )"(\w+)"/g;
const STRING_LITERAL = /"([^"\n]+)"/g;
const ERASURE_STEPS = /type ErasureStepName =([^;]+);/;

type Use = { name: string; path: string; symbol: string };

const filesUnder = (root: string, directory: string) =>
    existsSync(join(root, directory))
        ? readdirSync(join(root, directory), { recursive: true })
              .map(String)
              .filter((file) => file.endsWith(".ts"))
              .map((file) => `${directory}/${file}`)
        : [];

const entriesOf = (root: string, directory: string) =>
    existsSync(join(root, directory)) ? readdirSync(join(root, directory)) : [];

function keysOf(node: ts.Node | undefined): string[] {
    return node && ts.isObjectLiteralExpression(node)
        ? node.properties.flatMap((property) => propertyName(property) ?? [])
        : [];
}

function stringsOf(node: ts.Node | undefined): string[] {
    if (!node) {
        return [];
    }
    if (ts.isStringLiteralLike(node)) {
        return [node.text];
    }
    return node.getChildren().flatMap(stringsOf);
}

/** Every name the repository already takes, read from disk on each run. */
function usesIn(root: string) {
    const read = (path: string) =>
        existsSync(join(root, path))
            ? readFileSync(join(root, path), "utf8")
            : "";
    const source = (path: string) => parseSource(path, read(path));
    const uses: Record<
        "member" | "type" | "segment" | "key" | "collection" | "errorCode",
        Use[]
    > = {
        member: [],
        type: [],
        segment: [],
        key: [],
        collection: [],
        errorCode: [],
    };
    const add = (
        kind: keyof typeof uses,
        names: string[],
        path: string,
        symbol: (name: string) => string
    ) => {
        uses[kind].push(
            ...names.map((name) => ({ name, path, symbol: symbol(name) }))
        );
    };

    for (const path of [REGISTERED_FILES.sdkClient, CLIENT_BASE]) {
        for (const node of source(path).statements) {
            if (ts.isClassDeclaration(node)) {
                const className = node.name?.text;
                add(
                    "member",
                    node.members.flatMap((member) =>
                        member.name && ts.isIdentifier(member.name)
                            ? [member.name.text]
                            : []
                    ),
                    path,
                    (name) => `${className}.${name}`
                );
            }
        }
    }

    for (const path of filesUnder(root, SDK_TYPES)) {
        const declared = source(path).statements.flatMap((node) =>
            (ts.isTypeAliasDeclaration(node) ||
                ts.isEnumDeclaration(node) ||
                ts.isInterfaceDeclaration(node) ||
                ts.isClassDeclaration(node)) &&
            node.name
                ? [node.name.text]
                : []
        );
        add("type", declared, path, (name) => name);
    }

    for (const directory of [API_ROUTES, WEB_PAGES]) {
        add("segment", entriesOf(root, directory), directory, (name) => name);
    }
    add(
        "segment",
        stringsOf(
            findVariable(
                source(REGISTERED_FILES.appLayout),
                "APP_ZONE_LOCALE_SEGMENTS"
            )
        ),
        REGISTERED_FILES.appLayout,
        () => "APP_ZONE_LOCALE_SEGMENTS"
    );

    const keys = (path: string, symbol: string, node: ts.Node | undefined) =>
        add("key", keysOf(node), path, (name) => `${symbol}.${name}`);
    const variable = (path: string, name: string) =>
        findVariable(source(path), name);

    keys(
        REGISTERED_FILES.queryKeys,
        "queryKeys",
        variable(REGISTERED_FILES.queryKeys, "queryKeys")
    );
    keys(
        REGISTERED_FILES.paths,
        "COMMON_ROUTES",
        returnedValue(variable(REGISTERED_FILES.paths, "COMMON_ROUTES"))
    );
    keys(
        REGISTERED_FILES.pageTranslations,
        "commonTranslations",
        dig(variable(REGISTERED_FILES.pageTranslations, "commonTranslations"), [
            "en",
        ])
    );
    keys(
        REGISTERED_FILES.routeTranslations,
        "routes.platform",
        dig(
            variable(
                REGISTERED_FILES.routeTranslations,
                "commonRoutesTranslations"
            ),
            ["en", "platform"]
        )
    );
    add(
        "key",
        ["entities", "truncated"],
        REGISTERED_FILES.accountExport,
        (name) => `records.${name}`
    );
    add(
        "key",
        keysOf(variable(REGISTERED_FILES.records, "sources")),
        REGISTERED_FILES.records,
        (name) => `records.${name}`
    );
    const steps = read(ERASURE).match(ERASURE_STEPS)?.[1] ?? "";
    add(
        "key",
        [...steps.matchAll(STRING_LITERAL)].map((match) => match[1]),
        ERASURE,
        (name) => `ErasureStepName.${name}`
    );

    for (const path of filesUnder(root, REPOSITORIES)) {
        add(
            "collection",
            [...read(path).matchAll(COLLECTION)].map((match) => match[1]),
            path,
            (name) => `collection ${name}`
        );
    }
    add(
        "collection",
        [
            ...read(REGISTERED_FILES.indexes).matchAll(
                /"collectionGroup":\s*"(\w+)"/g
            ),
        ].map((match) => match[1]),
        REGISTERED_FILES.indexes,
        (name) => `collection ${name}`
    );
    add(
        "errorCode",
        keysOf(
            dig(
                variable(REGISTERED_FILES.apiErrors, "sharedUtilsTranslations"),
                ["en", "apiErrors"]
            )
        ),
        REGISTERED_FILES.apiErrors,
        (name) => `apiErrors.${name}`
    );

    return { uses, source };
}

/** Panel tabs need a unique title per area, so a plural label cannot repeat one. */
function titleConflicts(
    resource: Resource,
    source: (path: string) => ts.SourceFile
): string[] {
    const routes = findVariable(
        source(REGISTERED_FILES.routeTranslations),
        "commonRoutesTranslations"
    );
    const account = findVariable(
        source(ACCOUNT_PAGE),
        "commonAccountPageTranslations"
    );

    return Object.entries(resource.labels).flatMap(([locale, { plural }]) => {
        const taken = [
            ...stringsOf(dig(routes, [locale, "platform"])),
            ...stringsOf(dig(account, [locale, "title"])),
        ];
        return taken.includes(plural)
            ? [`labels.${locale}.plural: "${plural}" is already a panel title`]
            : [];
    });
}

export function findNameConflicts(
    root: string,
    resource: Resource,
    newFiles: string[] = []
): string[] {
    const { names, fields } = resource;
    const { uses, source } = usesIn(root);
    const problems: string[] = [];
    const check = (kind: keyof typeof uses, candidates: string[]) => {
        for (const use of uses[kind]) {
            if (candidates.includes(use.name)) {
                problems.push(
                    `"${use.name}" is already in use: ${use.path} (${use.symbol})`
                );
            }
        }
    };

    for (const path of newFiles) {
        if (existsSync(join(root, path))) {
            problems.push(`${path} already exists`);
        }
    }
    check("member", [names.camel, names.camelPlural]);
    check("type", [
        `${names.pascal}DTO`,
        `Create${names.pascal}Request`,
        `Update${names.pascal}Request`,
        ...fields
            .filter((field) => field.type === "select")
            .map((field) => `${names.pascal}${pascalCase(field.name)}`),
    ]);
    check("segment", [names.kebabPlural]);
    check("key", [names.camel, names.camelPlural]);
    check("collection", [names.camel]);
    check("errorCode", [names.notFoundCode]);

    return [...new Set([...problems, ...titleConflicts(resource, source)])];
}

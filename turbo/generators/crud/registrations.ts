import ts from "typescript";
import type { Resource } from "./answers";
import {
    addImport,
    appendTo,
    dig,
    findVariable,
    insertAt,
    parseSource,
    propertyName,
    returnedValue,
} from "./insert";
import { LOCALES, type Locale, midSentence } from "./names";

const PAGE_SIZE = 20;
const I18N = "packages/internationalization/translations";

export const REGISTERED_FILES = {
    sdkTypes: "packages/sdk/src/types/index.ts",
    sdkClient: "packages/sdk/src/client/index.ts",
    accountExport: "packages/sdk/src/types/account/account.ts",
    records: "apps/api/(shared)/lib/organization-records.ts",
    indexes: "firestore.indexes.json",
    queryKeys: "apps/app/shared/lib/queryKeys.ts",
    pagination: "apps/app/shared/lib/pagination.ts",
    panelTitles: "apps/app/shared/lib/panelTitles.ts",
    paths: "apps/app/app/[locale]/(authenticated)/(common)/paths.ts",
    navRoutes: "apps/app/app/[locale]/(authenticated)/(common)/routes.tsx",
    appLayout: "packages/next-config/app-layout.ts",
    pageTranslations: `${I18N}/apps/app/pages/common/index.ts`,
    routeTranslations: `${I18N}/apps/app/pages/common/routes/index.ts`,
    apiErrors: `${I18N}/packages/shared/utils.ts`,
} as const;

const ROUTE_TITLES: Record<
    Locale,
    { create: string; update: string; notFound: string }
> = {
    "pt-br": {
        create: "Criar",
        update: "Editar",
        notFound: "registro não encontrado.",
    },
    en: { create: "Create", update: "Edit", notFound: "record not found." },
    es: {
        create: "Crear",
        update: "Editar",
        notFound: "registro no encontrado.",
    },
};

class AnchorError extends Error {
    constructor(path: string, symbol: string) {
        super(`${path}: ${symbol} not found. Nothing was written.`);
        this.name = "AnchorError";
    }
}

type Anchor = {
    path: string;
    text: string;
    symbol: string;
    find: (source: ts.SourceFile) => ts.Node | undefined;
};

/** Finds a list in one file, failing with the file and the symbol that moved. */
function anchor<List extends ts.Node>(
    { path, text, symbol, find }: Anchor,
    isList: (node: ts.Node) => node is List
): List {
    const node = find(parseSource(path, text));
    if (!(node && isList(node))) {
        throw new AnchorError(path, symbol);
    }
    return node;
}

type Edit = (text: string, resource: Resource, path: string) => string;

/** Appends to a list reached from a top-level symbol. */
function append(
    text: string,
    path: string,
    [variable, ...keys]: string[],
    item: string
): string {
    const list = anchor(
        {
            path,
            text,
            symbol: [variable, ...keys].join("."),
            find: (source) => dig(findVariable(source, variable), keys),
        },
        ts.isObjectLiteralExpression
    );
    return appendTo(text, list, item);
}

const sdkClient: Edit = (text, { names }, path) => {
    const source = parseSource(path, text);
    const client = source.statements
        .filter(ts.isClassDeclaration)
        .find((node) => node.name?.text === "Client");
    const property = client?.members.filter(ts.isPropertyDeclaration).at(-1);
    const body = client?.members.find(ts.isConstructorDeclaration)?.body;
    if (!(property && body)) {
        throw new AnchorError(path, "class Client");
    }
    const action = `${names.pascal}Actions`;
    // The constructor comes after the properties: editing it first keeps both offsets valid.
    let next = insertAt(
        text,
        body.end - 1,
        `this.${names.camel} = new ${action}(this);\n`
    );
    next = insertAt(next, property.end, `\n${names.camel}!: ${action};`);
    return addImport(
        next,
        `import ${action} from "../actions/${names.kebab}/action";`
    );
};

const accountExport: Edit = (text, { names }, path) => {
    const source = parseSource(path, text);
    const alias = source.statements
        .filter(ts.isTypeAliasDeclaration)
        .find((node) => node.name.text === "AccountDataExportDTO");
    const records =
        alias && ts.isTypeLiteralNode(alias.type)
            ? alias.type.members
                  .filter(ts.isPropertySignature)
                  .find((member) => member.name.getText(source) === "records")
            : undefined;
    const truncated =
        records?.type && ts.isTypeLiteralNode(records.type)
            ? records.type.members.find(
                  (member) => member.name?.getText(source) === "truncated"
              )
            : undefined;
    if (!truncated) {
        throw new AnchorError(path, "AccountDataExportDTO.records.truncated");
    }
    const next = insertAt(
        text,
        truncated.getStart(source),
        `${names.camelPlural}: ${names.pascal}DTO[];\n`
    );
    return addImport(
        next,
        `import type { ${names.pascal}DTO } from "../${names.kebab}/${names.kebab}";`
    );
};

const records: Edit = (text, { names }, path) => {
    const repository = `${names.camel}Repository`;
    return addImport(
        append(text, path, ["sources"], `${names.camelPlural}: ${repository}`),
        `import { ${repository} } from "../repositories/${names.kebab}.repository";`
    );
};

const indexes: Edit = (text, { names }, path) => {
    const list = anchor(
        {
            path,
            text,
            symbol: "indexes",
            find: (source) => {
                const [statement] = source.statements;
                return statement && ts.isExpressionStatement(statement)
                    ? dig(statement.expression, ["indexes"])
                    : undefined;
            },
        },
        ts.isArrayLiteralExpression
    );
    const index = {
        collectionGroup: names.camel,
        queryScope: "COLLECTION",
        fields: [
            { fieldPath: "organizationId", order: "ASCENDING" },
            { fieldPath: "deletedAt", order: "ASCENDING" },
            { fieldPath: "createdAt", order: "DESCENDING" },
        ],
    };
    return appendTo(text, list, JSON.stringify(index));
};

const queryKeys: Edit = (text, { names }, path) => {
    const key = names.camelPlural;
    return append(
        text,
        path,
        ["queryKeys"],
        `${key}: {
all: ["${key}"] as const,
list: () => [...queryKeys.${key}.all, "list"] as const,
detail: (id: string) => [...queryKeys.${key}.all, "detail", id] as const,
}`
    );
};

const panelTitles: Edit = (text, { names }, path) => {
    const route = `/${names.kebabPlural}`;
    const title = (leaf: string) =>
        `(dictionary: Dictionary) =>\ndictionary.apps.app.pages.common.routes.platform.${names.camelPlural}.${leaf}`;
    return append(
        text,
        path,
        ["PANEL_PAGE_TITLES"],
        `"${route}": ${title("list")},
"${route}/create": ${title("create")},
"${route}/edit/[id]": ${title("update")}`
    );
};

const paths: Edit = (text, { names }, path) => {
    const list = anchor(
        {
            path,
            text,
            symbol: "COMMON_ROUTES",
            find: (source) =>
                returnedValue(findVariable(source, "COMMON_ROUTES")),
        },
        ts.isObjectLiteralExpression
    );
    const route = `/${names.kebabPlural}`;
    const label = `dictionary?.apps.app.pages.common.routes.platform.${names.camelPlural}`;
    return appendTo(
        text,
        list,
        `${names.camelPlural}: {
list: { label: ${label}.list, url: buildPath("${route}") },
create: { label: ${label}.create, url: buildPath("${route}/create") },
update: (id: string) => ({ label: ${label}.update, url: buildPath(\`${route}/edit/\${id}\`) }),
}`
    );
};

function addIcon(text: string, path: string, icon: string): string {
    const source = parseSource(path, text);
    const bindings = source.statements
        .filter(ts.isImportDeclaration)
        .find(
            (node) =>
                (node.moduleSpecifier as ts.StringLiteral).text ===
                "lucide-react"
        )?.importClause?.namedBindings;
    if (!(bindings && ts.isNamedImports(bindings))) {
        return addImport(text, `import { ${icon} } from "lucide-react";`);
    }
    if (bindings.elements.some((element) => element.name.text === icon)) {
        return text;
    }
    return insertAt(text, bindings.elements[0].getStart(source), `${icon}, `);
}

/** The new item goes before the last one when that one is a group, such as Settings. */
const navRoutes: Edit = (text, { names }, path) => {
    const list = anchor(
        {
            path,
            text,
            symbol: "useCommonNavRoutes",
            find: (source) => {
                const returned = returnedValue(
                    findVariable(source, "useCommonNavRoutes")
                );
                return returned && ts.isCallExpression(returned)
                    ? returnedValue(returned.arguments[0])
                    : returned;
            },
        },
        ts.isArrayLiteralExpression
    );
    const item = `{
title: dictionary.apps.app.pages.common.routes.platform.${names.camelPlural}.list,
url: routes.${names.camelPlural}.list.url,
icon: FolderIcon,
isActive: true,
}`;
    const last = list.elements.at(-1);
    const isGroup =
        last &&
        ts.isObjectLiteralExpression(last) &&
        last.properties.some((property) => propertyName(property) === "items");
    const next = isGroup
        ? insertAt(text, last.pos, `\n${item},`)
        : appendTo(text, list, item);
    return addIcon(next, path, "FolderIcon");
};

const pageTranslations: Edit = (text, { names }, path) => {
    const symbol = `common${names.pascalPlural}PageTranslations`;
    let next = text;
    for (const locale of LOCALES) {
        next = append(
            next,
            path,
            ["commonTranslations", locale],
            `${names.camelPlural}: ${symbol}${locale.includes("-") ? `["${locale}"]` : `.${locale}`}`
        );
    }
    return addImport(
        next,
        `import { ${symbol} } from "./${names.kebabPlural}";`
    );
};

const routeTranslations: Edit = (text, { names, labels }, path) => {
    let next = text;
    for (const locale of LOCALES) {
        const { singular, plural } = labels[locale];
        const titles = ROUTE_TITLES[locale];
        next = append(
            next,
            path,
            ["commonRoutesTranslations", locale, "platform"],
            `${names.camelPlural}: ${JSON.stringify({
                list: plural,
                create: `${titles.create} ${midSentence(singular)}`,
                update: `${titles.update} ${midSentence(singular)}`,
            })}`
        );
    }
    return next;
};

const apiErrors: Edit = (text, { names, labels }, path) => {
    let next = text;
    for (const locale of LOCALES) {
        const message = `${labels[locale].singular}: ${ROUTE_TITLES[locale].notFound}`;
        next = append(
            next,
            path,
            ["sharedUtilsTranslations", locale, "apiErrors"],
            `${names.notFoundCode}: ${JSON.stringify(message)}`
        );
    }
    return next;
};

const EDITS: Record<keyof typeof REGISTERED_FILES, Edit> = {
    sdkTypes: (text, { names }) => `${text}export * from "./${names.kebab}";\n`,
    sdkClient,
    accountExport,
    records,
    indexes,
    queryKeys,
    pagination: (text, { names }) =>
        `${text}\nexport const ${names.pageSizeConstant} = ${PAGE_SIZE};\n`,
    panelTitles,
    paths,
    navRoutes,
    appLayout: (text, { names }, path) => {
        const list = anchor(
            {
                path,
                text,
                symbol: "APP_ZONE_LOCALE_SEGMENTS",
                find: (source) =>
                    findVariable(source, "APP_ZONE_LOCALE_SEGMENTS"),
            },
            ts.isArrayLiteralExpression
        );
        return appendTo(text, list, `"${names.kebabPlural}"`);
    },
    pageTranslations,
    routeTranslations,
    apiErrors,
};

/** Returns the new content of every registry file; writes nothing. */
export function registerResource(
    read: (path: string) => string,
    resource: Resource
): Map<string, string> {
    return new Map(
        Object.entries(REGISTERED_FILES).map(([key, path]) => [
            path,
            EDITS[key as keyof typeof REGISTERED_FILES](
                read(path),
                resource,
                path
            ),
        ])
    );
}

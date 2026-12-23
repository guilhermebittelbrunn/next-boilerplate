import { rmSync } from "node:fs";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseAnswers } from "../crud/answers";
import { parseSource } from "../crud/insert";
import { REGISTERED_FILES, registerResource } from "../crud/registrations";
import { findNameConflicts } from "../crud/usedNames";
import { fixture } from "./fixture";
import { readFrom, repoCopy, writeTo } from "./repoCopy";

/** One import plus one use per menu item. */
const ICON_MENTIONS = 3;

const product = parseAnswers(fixture("product"));
const category = parseAnswers(fixture("category"));

let root: string;
beforeEach(() => {
    root = repoCopy();
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const syntaxErrors = (files: Map<string, string>) =>
    [...files].flatMap(([path, text]) =>
        (
            parseSource(path, text) as ts.SourceFile & {
                parseDiagnostics: ts.Diagnostic[];
            }
        ).parseDiagnostics.map(
            (diagnostic) =>
                `${path}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`
        )
    );

const EXPECTED: Record<keyof typeof REGISTERED_FILES, string> = {
    sdkTypes: 'export * from "./product";',
    sdkClient: "this.product = new ProductActions(this);",
    accountExport: "products: ProductDTO[];",
    records: "products: productRepository",
    indexes: '"collectionGroup":"product"',
    queryKeys: "queryKeys.products.all",
    pagination: "PRODUCTS_PAGE_SIZE = 20",
    panelTitles: '"/products/edit/[id]"',
    paths: "url: buildPath(`/products/edit/",
    navRoutes: "routes.products.list.url",
    appLayout: '"products"',
    pageTranslations: 'commonProductsPageTranslations["es"]',
    routeTranslations: '"create":"Criar produto"',
    apiErrors: 'PRODUCT_NOT_FOUND: "Product: record not found."',
};

describe("registrations", () => {
    it("registers the resource in every file, leaving them parseable", () => {
        const files = registerResource(readFrom(root), product);

        for (const [key, path] of Object.entries(REGISTERED_FILES)) {
            expect(files.get(path), path).toContain(
                EXPECTED[key as keyof typeof REGISTERED_FILES]
            );
        }
        expect(syntaxErrors(files)).toEqual([]);
    });

    it("puts the menu item before the settings group", () => {
        const menu = registerResource(readFrom(root), product).get(
            REGISTERED_FILES.navRoutes
        ) as string;

        expect(menu.indexOf("routes.products.list.url")).toBeLessThan(
            menu.indexOf("Settings2Icon,\n                items")
        );
    });

    it("takes a second resource without repeating the icon", () => {
        writeTo(root, registerResource(readFrom(root), product));
        const files = registerResource(readFrom(root), category);
        const menu = files.get(REGISTERED_FILES.navRoutes) as string;

        expect(menu.match(/FolderIcon,/g)).toHaveLength(ICON_MENTIONS);
        expect(syntaxErrors(files)).toEqual([]);
    });

    it("does not depend on the example slice", () => {
        const withoutExample = (path: string) =>
            readFrom(root)(path).replace(/\bentities\b/g, "widgets");

        expect(syntaxErrors(registerResource(withoutExample, product))).toEqual(
            []
        );
    });

    it("names the file and symbol of a missing anchor", () => {
        const renamed = (path: string) =>
            readFrom(root)(path).replace(
                "const queryKeys =",
                "const cacheKeys ="
            );

        expect(() => registerResource(renamed, product)).toThrow(
            "apps/app/shared/lib/queryKeys.ts: queryKeys not found. Nothing was written."
        );
    });

    it("leaves the name taken once registered", () => {
        writeTo(root, registerResource(readFrom(root), product));

        expect(findNameConflicts(root, product)).not.toEqual([]);
    });
});

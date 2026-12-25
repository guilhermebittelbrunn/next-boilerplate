import { rmSync } from "node:fs";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseAnswers } from "../crud/answers";
import { parseSource } from "../crud/insert";
import { REGISTERED_FILES, registerResource } from "../crud/registrations";
import { findNameConflicts } from "../crud/usedNames";
import { unusedFixture } from "./fixture";
import { readFrom, repoCopy, writeTo } from "./repoCopy";

/** One import plus one use per menu item. */
const ICON = /FolderIcon,/g;
const iconMentions = (menu: string) => menu.match(ICON)?.length ?? 0;

const product = parseAnswers(unusedFixture("product"));
const category = parseAnswers(unusedFixture("category"));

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
    sdkTypes: 'export * from "./sample-product";',
    sdkClient: "this.sampleProduct = new SampleProductActions(this);",
    accountExport: "sampleProducts: SampleProductDTO[];",
    records: "sampleProducts: sampleProductRepository",
    indexes: '"collectionGroup":"sampleProduct"',
    queryKeys: "queryKeys.sampleProducts.all",
    pagination: "SAMPLE_PRODUCTS_PAGE_SIZE = 20",
    panelTitles: '"/sample-products/edit/[id]"',
    paths: "url: buildPath(`/sample-products/edit/",
    navRoutes: "routes.sampleProducts.list.url",
    appLayout: '"sample-products"',
    pageTranslations: "commonSampleProductsPageTranslations.es",
    routeTranslations: '"create":"Criar sampleProduto"',
    apiErrors: 'SAMPLE_PRODUCT_NOT_FOUND: "SampleProduct: record not found."',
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

        expect(menu.indexOf("routes.sampleProducts.list.url")).toBeLessThan(
            menu.indexOf("Settings2Icon,\n                items")
        );
    });

    it("takes a second resource without repeating the icon", () => {
        writeTo(root, registerResource(readFrom(root), product));
        const before = iconMentions(readFrom(root)(REGISTERED_FILES.navRoutes));
        const files = registerResource(readFrom(root), category);
        const menu = files.get(REGISTERED_FILES.navRoutes) as string;

        expect(iconMentions(menu)).toBe(before + 1);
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

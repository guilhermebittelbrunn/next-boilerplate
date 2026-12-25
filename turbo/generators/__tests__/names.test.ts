import { describe, expect, it } from "vitest";
import { humanize, midSentence, resourceNames } from "../crud/names";

describe("resource names", () => {
    it("derives every form of a compound name", () => {
        expect(resourceNames("salesOrder", "salesOrders")).toEqual({
            camel: "salesOrder",
            pascal: "SalesOrder",
            camelPlural: "salesOrders",
            pascalPlural: "SalesOrders",
            kebab: "sales-order",
            kebabPlural: "sales-orders",
            notFoundCode: "SALES_ORDER_NOT_FOUND",
            pageSizeConstant: "SALES_ORDERS_PAGE_SIZE",
        });
    });

    it("keeps an irregular plural as given", () => {
        expect(resourceNames("category", "categories").kebabPlural).toBe(
            "categories"
        );
    });

    it("spells out identifiers and keeps acronyms", () => {
        expect(humanize("releaseDate")).toBe("Release date");
        expect(midSentence("Produto")).toBe("produto");
        expect(midSentence("CNPJ")).toBe("CNPJ");
    });
});

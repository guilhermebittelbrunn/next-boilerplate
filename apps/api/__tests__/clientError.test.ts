import { describe, expect, it } from "vitest";
import { toClientError } from "@/(shared)/lib/client-error";

const ORIGIN = "https://app.example.com";

const frame = (filename: string, name?: string) => ({
    function: name,
    filename,
    lineno: 1,
    colno: 2,
});

const clean = (overrides: Partial<Parameters<typeof toClientError>[0]>) =>
    toClientError({
        app: "app",
        page: "/pt-br",
        type: "TypeError",
        frames: [],
        ...overrides,
    });

describe("toClientError", () => {
    it.each([
        ["/pt-br/entities/edit/Ab3xY9", "/pt-br/entities/edit/*"],
        ["/en/users/joao@example.com", "/en/users/*"],
        ["/en/reset?oobCode=secret", "/en/reset"],
        ["/en/reset#token", "/en/reset"],
    ])("masks the page %s", (page, expected) => {
        expect(clean({ page }).page).toBe(expected);
    });

    it.each([
        [
            `${ORIGIN}/_next/static/chunks/a.js?dpl=1`,
            "/_next/static/chunks/a.js",
        ],
        [
            `${ORIGIN}/app-static/_next/static/chunks/%5Broot%5D.js`,
            "/_next/static/chunks/%5Broot%5D.js",
        ],
        [`${ORIGIN}/joao@example.com/_next/static/a.js`, "/_next/static/a.js"],
    ])("keeps only the built asset of %s", (filename, expected) => {
        expect(clean({ frames: [frame(filename)] }).frames).toEqual([
            { filename: expected, lineno: 1, colno: 2, in_app: true },
        ]);
    });

    it.each([
        "chrome-extension://abc/content.js",
        `${ORIGIN}/en/reset?oobCode=secret`,
        "not a url",
    ])("drops the frame of %s", (filename) => {
        expect(clean({ frames: [frame(filename)] }).frames).toEqual([]);
    });

    it("replaces a type and omits a function name that are not names", () => {
        const error = clean({
            type: "failed for joao@example.com",
            frames: [
                frame(`${ORIGIN}/_next/static/a.js`, "joao@example.com"),
                frame(
                    `${ORIGIN}/_next/static/a.js`,
                    "async Object.<anonymous> [as render]"
                ),
            ],
        });

        expect(error.type).toBe("Error");
        expect(error.frames.map((item) => item.function)).toEqual([
            undefined,
            "async Object.<anonymous> [as render]",
        ]);
    });
});

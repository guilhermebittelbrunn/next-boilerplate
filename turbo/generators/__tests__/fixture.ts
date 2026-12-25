import { readFileSync } from "node:fs";
import { join } from "node:path";

export const fixture = (name: "product" | "category") =>
    readFileSync(
        join(__dirname, "..", "crud", "fixtures", `${name}.json`),
        "utf8"
    );

const DOMAIN_WORDS = /[pP]rodu|[cC]ategor/g;

/**
 * The same answers under names no fork is likely to take, for tests that read the
 * repository: a fork that generated `product` would otherwise make them refuse it.
 */
export const unusedFixture = (name: "product" | "category") =>
    fixture(name).replace(DOMAIN_WORDS, (word) => {
        const prefix = word.startsWith(word[0].toUpperCase())
            ? "Sample"
            : "sample";
        return `${prefix}${word[0].toUpperCase()}${word.slice(1)}`;
    });

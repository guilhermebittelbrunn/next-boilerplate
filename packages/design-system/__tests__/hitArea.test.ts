import { readFileSync } from "node:fs";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const PACKAGE_ROOT = path.resolve(__dirname, "..");
const SPACING_UNIT_PX = 4;
const SMALLEST_CONTROL_PX = 16;
const MIN_TARGET_PX = 24;
const INSET_MULTIPLIER = /inset:\s*calc\(var\(--spacing\)\s*\*\s*(-[\d.]+)\)/;

function hitAreaBlock(): string {
    const css = readFileSync(
        path.join(PACKAGE_ROOT, "styles/globals.css"),
        "utf8"
    );
    const start = css.indexOf("@utility hit-area");
    if (start === -1) {
        throw new Error("globals.css lost the `@utility hit-area` declaration");
    }
    let depth = 0;
    for (let index = css.indexOf("{", start); index < css.length; index++) {
        if (css[index] === "{") {
            depth++;
        } else if (css[index] === "}") {
            depth--;
            if (depth === 0) {
                return css.slice(start, index + 1);
            }
        }
    }
    throw new Error("Unbalanced `@utility hit-area` block in globals.css");
}

async function compiledHitArea(): Promise<string> {
    const input = [
        '@import "tailwindcss/utilities" source(none);',
        hitAreaBlock(),
        '@source inline("hit-area");',
    ].join("\n");
    const result = await postcss([
        tailwind({ base: PACKAGE_ROOT, optimize: false }),
    ]).process(input, { from: path.join(PACKAGE_ROOT, "styles/input.css") });
    return result.css;
}

describe("hit-area utility", () => {
    it("compiles to a pseudo-element that only grows the target under a coarse pointer", async () => {
        const css = await compiledHitArea();
        const coarse = css.slice(css.indexOf("@media (pointer: coarse)"));

        expect(css).toContain(".hit-area {");
        expect(css).toContain("position: relative;");
        expect(coarse).toContain("&::after");
        expect(coarse).toContain("position: absolute;");
        expect(coarse).toMatch(INSET_MULTIPLIER);
    });

    it("brings the smallest control to the 24 px WCAG 2.5.8 minimum", () => {
        const multiplier = Number(hitAreaBlock().match(INSET_MULTIPLIER)?.[1]);
        const grown = SMALLEST_CONTROL_PX - 2 * multiplier * SPACING_UNIT_PX;

        expect(grown).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    });
});

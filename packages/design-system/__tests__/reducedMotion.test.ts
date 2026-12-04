import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SLOWED_SPIN = /animation-duration:\s*3s\s*!important/;
const ANIMATION_OFF = /animation:\s*none\s*!important/;

const css = readFileSync(
    path.resolve(__dirname, "../styles/globals.css"),
    "utf8"
);

function reducedMotionBlock(): string {
    const start = css.indexOf("@media (prefers-reduced-motion: reduce)");
    if (start === -1) {
        throw new Error("globals.css lost its prefers-reduced-motion block");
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
    throw new Error("Unbalanced prefers-reduced-motion block in globals.css");
}

function declarationsOf(block: string, selector: string): string {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rule = block.match(new RegExp(`${escaped}[^{]*\\{([^}]*)\\}`));
    return rule?.[1] ?? "";
}

describe("globals.css under prefers-reduced-motion", () => {
    const block = reducedMotionBlock();

    it("slows the spinner to a third of its speed instead of stopping it", () => {
        expect(
            declarationsOf(block, ".animate-spin"),
            ".animate-spin must keep `animation-duration: 3s !important`"
        ).toMatch(SLOWED_SPIN);
    });

    it.each([".animate-caret-blink", '[data-slot="accordion-content"]'])(
        "turns the %s animation off",
        (selector) => {
            expect(
                declarationsOf(block, selector),
                `${selector} must keep \`animation: none !important\``
            ).toMatch(ANIMATION_OFF);
        }
    );
});

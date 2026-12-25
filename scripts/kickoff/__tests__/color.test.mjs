/** biome-ignore-all lint/style/noMagicNumbers: the expected coefficients are the cases under test. */
/** biome-ignore-all lint/performance/useTopLevelRegex: each pattern is the expectation of the case that reads it. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    DARK_TEXT,
    formatOklch,
    hexToOklch,
    LIGHT_TEXT,
    measurePrimary,
    oklchToHex,
    parseOklch,
    pickText,
    resolveDark,
    resolveLight,
} from "../color.mjs";

const surfaces = (background, card, muted) => ({
    background: parseOklch(background),
    card: parseOklch(card),
    muted: parseOklch(muted),
});

const LIGHT = {
    surfaces: surfaces(
        "oklch(0.985 0.002 264)",
        "oklch(1 0 0)",
        "oklch(0.955 0.005 264)"
    ),
    text: LIGHT_TEXT,
    ringAlpha: 0.7,
};
const DARK = {
    surfaces: surfaces(
        "oklch(0.165 0.009 264)",
        "oklch(0.2 0.01 264)",
        "oklch(0.25 0.011 264)"
    ),
    text: DARK_TEXT,
    ringAlpha: 0.7,
};

const dark = (hex) =>
    formatOklch(resolveDark(resolveLight(hex, LIGHT).color, DARK).color);

describe("colour conversion", () => {
    it("converts hex to rounded oklch", () => {
        assert.equal(
            formatOklch(hexToOklch("#2559BF")),
            "oklch(0.491 0.17 262)"
        );
        assert.equal(
            formatOklch(hexToOklch("#18181b")),
            "oklch(0.21 0.006 285.9)"
        );
    });

    it("goes back to the same hex", () => {
        assert.equal(oklchToHex(hexToOklch("#dc2626")), "#dc2626");
    });

    it("gives greys a zero hue instead of NaN", () => {
        for (const hex of ["#000000", "#ffffff", "#808080"]) {
            const { l, c, h } = hexToOklch(hex);
            assert.ok(Number.isFinite(l));
            assert.deepEqual([c, h], [0, 0]);
        }
    });

    it("reads a percentage lightness and refuses other formats", () => {
        assert.equal(parseOklch("oklch(49% 0.17 262)").l, 0.49);
        assert.throws(() => parseOklch("#2559bf"));
        assert.throws(() => hexToOklch("#fff"));
    });
});

describe("light theme", () => {
    it("approves the core blue as it is", () => {
        const result = resolveLight("#2559bf", LIGHT);

        assert.equal(result.proposal, null);
        assert.equal(result.measure.text, LIGHT_TEXT);
    });

    it("refuses yellow and proposes a colour that passes when pasted back", () => {
        const { proposal } = resolveLight("#facc15", LIGHT);

        assert.equal(proposal.hex, "#7a6202");
        assert.equal(resolveLight(proposal.hex, LIGHT).proposal, null);
    });

    it("counts the focus ring among the pairs", () => {
        const faint = { ...LIGHT, ringAlpha: 0.4 };
        const { approved, pairs } = measurePrimary(
            hexToOklch("#2559bf"),
            faint
        );

        assert.equal(approved, false);
        assert.ok(
            pairs
                .filter(({ ratio, minimum }) => ratio < minimum)
                .every(({ name }) => name.startsWith("anel de foco"))
        );
    });
});

describe("dark theme", () => {
    it("keeps the hue and caps the chroma of a chromatic colour", () => {
        assert.equal(dark("#2559bf"), "oklch(0.72 0.109 262)");
        assert.equal(dark("#c60113"), "oklch(0.72 0.15 27.2)");
    });

    it("lifts a neutral further", () => {
        assert.equal(dark("#18181b"), "oklch(0.92 0.006 285.9)");
    });
});

describe("text on the colour", () => {
    const blue = hexToOklch("#2559bf");

    it("keeps the current text when it passes", () => {
        const current = parseOklch("oklch(0.97 0.02 100)");

        assert.equal(pickText(blue, current), current);
    });

    it("swaps it when it fails", () => {
        assert.equal(pickText(blue, DARK_TEXT), LIGHT_TEXT);
    });
});

/** biome-ignore-all lint/style/noMagicNumbers: the OKLab and WCAG coefficients are published constants; naming each entry of a 3x3 matrix would hide the reference they are checked against. */

// The maths repeats packages/design-system/__tests__/themeContrast.test.ts on purpose, so that
// test stays an independent check of what this module approves.

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const OKLCH_VALUE = /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/;

const TEXT_MINIMUM = 4.5;
const NON_TEXT_MINIMUM = 3;
const TINT_ALPHA = 0.1;
const GAMUT_TOLERANCE = 1e-4;
const NEUTRAL_CHROMA = 0.04;
const DARK_LIGHTNESS = 0.72;
const DARK_NEUTRAL_LIGHTNESS = 0.92;
const DARK_CHROMA_CEILING = 0.15;
const CHROMA_BEYOND_SRGB = 0.4;

export const LIGHT_TEXT = { l: 0.985, c: 0.003, h: 264 };
export const DARK_TEXT = { l: 0.18, c: 0.03, h: 264 };

/** OKLab <-> linear sRGB, from Björn Ottosson's reference implementation. */
const OKLAB_TO_LMS = [
    [1, 0.396_337_777_4, 0.215_803_757_3],
    [1, -0.105_561_345_8, -0.063_854_172_8],
    [1, -0.089_484_177_5, -1.291_485_548],
];
const LMS_TO_LINEAR_SRGB = [
    [4.076_741_662_1, -3.307_711_591_3, 0.230_969_929_2],
    [-1.268_438_004_6, 2.609_757_401_1, -0.341_319_396_5],
    [-0.004_196_086_3, -0.703_418_614_7, 1.707_614_701],
];
const LINEAR_SRGB_TO_LMS = [
    [0.412_221_470_8, 0.536_332_536_3, 0.051_445_992_9],
    [0.211_903_498_2, 0.680_699_545_1, 0.107_396_956_6],
    [0.088_302_461_9, 0.281_718_837_6, 0.629_978_700_5],
];
const LMS_TO_OKLAB = [
    [0.210_454_255_3, 0.793_617_785, -0.004_072_046_8],
    [1.977_998_495_1, -2.428_592_205, 0.450_593_709_9],
    [0.025_904_037_1, 0.782_771_766_2, -0.808_675_766],
];

const round = (value, places) => Number(value.toFixed(places));
const dot = (row, vector) =>
    row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2];
const multiply = (matrix, vector) => matrix.map((row) => dot(row, vector));
const clip = (channel) => Math.min(1, Math.max(0, channel));

const encodeSrgb = (channel) =>
    channel <= 0.003_130_8
        ? 12.92 * channel
        : 1.055 * channel ** (1 / 2.4) - 0.055;

const decodeSrgb = (channel) =>
    channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const unclippedLinear = ({ l, c, h }) => {
    const hue = (h * Math.PI) / 180;
    const lms = multiply(OKLAB_TO_LMS, [
        l,
        c * Math.cos(hue),
        c * Math.sin(hue),
    ]);
    return multiply(
        LMS_TO_LINEAR_SRGB,
        lms.map((channel) => channel ** 3)
    );
};

const toLinear = (color) => unclippedLinear(color).map(clip);

export const isHexColor = (value) => HEX_COLOR.test(value);

export const hexToOklch = (hex) => {
    if (!isHexColor(hex)) {
        throw new Error(`cor fora do formato #rrggbb: ${hex}`);
    }
    const linear = [1, 3, 5].map((start) =>
        decodeSrgb(Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    );
    const [l, a, b] = multiply(
        LMS_TO_OKLAB,
        multiply(LINEAR_SRGB_TO_LMS, linear).map(Math.cbrt)
    );
    const c = round(Math.hypot(a, b), 3);
    const degrees = (Math.atan2(b, a) * 180) / Math.PI;
    return {
        l: round(l, 3),
        c,
        h: c === 0 ? 0 : round((degrees + 360) % 360, 1),
    };
};

export const oklchToHex = (color) =>
    `#${toLinear(color)
        .map((channel) =>
            Math.round(encodeSrgb(channel) * 255)
                .toString(16)
                .padStart(2, "0")
        )
        .join("")}`;

export const parseOklch = (value) => {
    const match = OKLCH_VALUE.exec(String(value).trim());
    if (!match) {
        throw new Error(`não é uma cor oklch(): ${value}`);
    }
    const [, lightness, chroma, hue] = match;
    return {
        l: lightness.endsWith("%")
            ? Number.parseFloat(lightness) / 100
            : Number(lightness),
        c: Number(chroma),
        h: Number(hue),
    };
};

export const formatOklch = ({ l, c, h }) => `oklch(${l} ${c} ${h})`;

const fitGamut = (color) => {
    let { c } = color;
    const fits = () =>
        unclippedLinear({ ...color, c }).every(
            (channel) =>
                channel >= -GAMUT_TOLERANCE && channel <= 1 + GAMUT_TOLERANCE
        );
    while (c > 0 && !fits()) {
        c = Math.max(0, round(c - 0.001, 3));
    }
    return { ...color, c };
};

const luminance = (linear) => dot([0.2126, 0.7152, 0.0722], linear);

const ratioBetween = (first, second) => {
    const [lighter, darker] = [luminance(first), luminance(second)].sort(
        (a, b) => b - a
    );
    return (lighter + 0.05) / (darker + 0.05);
};

/** Browsers composite translucent fills in gamma-encoded sRGB, so the blend happens there. */
const blend = (color, base, alpha) =>
    color.map((channel, index) =>
        decodeSrgb(
            encodeSrgb(channel) * alpha + encodeSrgb(base[index]) * (1 - alpha)
        )
    );

const contrast = (first, second) =>
    ratioBetween(toLinear(first), toLinear(second));

export const pickText = (primary, current) => {
    if (current && contrast(current, primary) >= TEXT_MINIMUM) {
        return current;
    }
    return contrast(LIGHT_TEXT, primary) >= contrast(DARK_TEXT, primary)
        ? LIGHT_TEXT
        : DARK_TEXT;
};

/** context = { surfaces: { background, card, muted }, text, ringAlpha } */
export const measurePrimary = (primary, { surfaces, text, ringAlpha }) => {
    const chosen = pickText(primary, text);
    const color = toLinear(primary);
    const base = (name) => toLinear(surfaces[name]);
    const pair = (name, ratio, minimum = TEXT_MINIMUM) => ({
        name,
        ratio,
        minimum,
    });
    const pairs = [
        pair("texto sobre a cor", contrast(chosen, primary)),
        ...["background", "card"].map((name) =>
            pair(`como texto em --${name}`, ratioBetween(color, base(name)))
        ),
        ...["background", "card", "muted"].map((name) =>
            pair(
                `sobre a tinta de 10% em --${name}`,
                ratioBetween(color, blend(color, base(name), TINT_ALPHA))
            )
        ),
        ...["card", "background"].map((name) =>
            pair(
                `anel de foco em --${name}`,
                ratioBetween(blend(color, base(name), ringAlpha), base(name)),
                NON_TEXT_MINIMUM
            )
        ),
    ];
    return {
        text: chosen,
        pairs,
        approved: pairs.every(({ ratio, minimum }) => ratio >= minimum),
    };
};

/** Closest lightness to `start`, same hue, that `passes` accepts; null when none does. */
export const nearestPassing = (start, passes) => {
    for (let step = 0; step <= 1000; step += 1) {
        for (const direction of step === 0 ? [1] : [-1, 1]) {
            const l = round(start.l + (direction * step) / 1000, 3);
            if (l >= 0 && l <= 1) {
                const candidate = fitGamut({ ...start, l });
                if (passes(candidate)) {
                    return candidate;
                }
            }
        }
    }
    return null;
};

export const resolveLight = (hex, context) => {
    const normalized = hex.toLowerCase();
    const color = hexToOklch(normalized);
    const measure = measurePrimary(color, context);
    if (measure.approved) {
        return { hex: normalized, color, measure, proposal: null };
    }
    // Measured after the round trip through hex, so the proposal still passes when it is
    // pasted back into the kickoff.
    const found = nearestPassing(
        color,
        (candidate) =>
            measurePrimary(hexToOklch(oklchToHex(candidate)), context).approved
    );
    if (!found) {
        return { hex: normalized, color, measure, proposal: undefined };
    }
    const proposed = oklchToHex(found);
    const proposedColor = hexToOklch(proposed);
    return {
        hex: normalized,
        color,
        measure,
        proposal: {
            hex: proposed,
            color: proposedColor,
            measure: measurePrimary(proposedColor, context),
        },
    };
};

const maxChroma = (l, h) => fitGamut({ l, c: CHROMA_BEYOND_SRGB, h }).c;

const deriveDark = ({ l, c, h }) => {
    if (c < NEUTRAL_CHROMA) {
        return { l: DARK_NEUTRAL_LIGHTNESS, c, h };
    }
    const saturation = Math.min(1, c / maxChroma(l, h));
    const ceiling = Math.min(maxChroma(DARK_LIGHTNESS, h), DARK_CHROMA_CEILING);
    return { l: DARK_LIGHTNESS, c: round(saturation * ceiling, 3), h };
};

export const resolveDark = (lightColor, context) => {
    const color = nearestPassing(
        deriveDark(lightColor),
        (candidate) => measurePrimary(candidate, context).approved
    );
    return color && { color, measure: measurePrimary(color, context) };
};

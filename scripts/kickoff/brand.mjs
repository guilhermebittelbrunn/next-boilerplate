import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import {
    formatOklch,
    hexToOklch,
    isHexColor,
    LIGHT_TEXT,
    oklchToHex,
    parseOklch,
    pickText,
    resolveDark,
    resolveLight,
} from "./color.mjs";
import {
    createEmptyKickoff,
    normalizeKickoff,
    RADIUS_REM,
} from "./documents.mjs";
import { kickoffFile, repoRoot, schema } from "./server.mjs";
import { validateAgainstSchema } from "./validate.mjs";

const GLOBALS_CSS = "packages/design-system/styles/globals.css";
const EMAIL_BRAND = "packages/email/brand.ts";
const ICON_SIZE = 32;
const APPLE_ICON_SIZE = 192;
const ICON_FORMATS = ["png", "jpeg", "webp", "svg"];
const APP_ICONS_DIR = "apps/app/app";
const WEB_ICONS_DIR = "apps/web/app/[locale]";

const PNG_COLOR_TYPE_OFFSET = 25;
const PNG_COLOR_TYPE_RGBA = 6;
const ICO_HEADER_BYTES = 22;
const ICO_TYPE_ICON = 1;
const ICO_TYPE_OFFSET = 2;
const ICO_COUNT_OFFSET = 4;
const ICO_WIDTH_OFFSET = 6;
const ICO_HEIGHT_OFFSET = 7;
const ICO_PLANES_OFFSET = 10;
const ICO_DEPTH_OFFSET = 12;
const ICO_DEPTH_BITS = 32;
const ICO_SIZE_OFFSET = 14;
const ICO_DATA_OFFSET = 18;

const COLOR_TOKENS = [
    "primary",
    "ring",
    "chart-1",
    "sidebar-primary",
    "sidebar-ring",
];
const TEXT_TOKENS = ["primary-foreground", "sidebar-primary-foreground"];
const RING_ALPHA =
    /:focus-visible:not\(\[aria-invalid="true"\], \[data-variant="destructive"\]\)\s*\{[^}]*color-mix\(in oklab, var\(--ring\) (\d+)%/;
const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;
const EMAIL_WHITE = "#ffffff";
const PERCENT = 100;
const MID_LIGHTNESS = 0.5;
const PAIR_NAME_WIDTH = 36;
const RATIO_WIDTH = 8;
const CONFIRMATIONS = ["s", "sim"];
const USAGE =
    "Uso: pnpm kickoff:brand [--logo <arquivo>] [--include-defaults] [--yes]";

const findBlock = (css, selector) => {
    const escaped = selector.replace(REGEX_SPECIALS, "\\$&");
    const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
    if (!match) {
        throw new Error(`bloco ${selector} não encontrado em ${GLOBALS_CSS}`);
    }
    const start = match.index + match[0].indexOf("{") + 1;
    return { start, body: match[1] };
};

const declaration = (name) => new RegExp(`(--${name}:\\s*)([^;]+)(;)`);

const readToken = (css, selector, name) => {
    const match = declaration(name).exec(findBlock(css, selector).body);
    if (!match) {
        throw new Error(`token --${name} não encontrado em ${selector}`);
    }
    return match[2].trim();
};

export const setTokens = (css, selector, values) => {
    const { start, body } = findBlock(css, selector);
    let next = body;
    for (const [name, value] of Object.entries(values)) {
        readToken(css, selector, name);
        next = next.replace(declaration(name), `$1${value}$3`);
    }
    return css.slice(0, start) + next + css.slice(start + body.length);
};

const readColorToken = (css, selector, name) => {
    const value = readToken(css, selector, name);
    try {
        return parseOklch(value);
    } catch (error) {
        throw new Error(`--${name} em ${selector} ${error.message}`);
    }
};

const emailField = (name) => new RegExp(`(${name}:\\s*")([^"]*)(")`);

const readEmailField = (email, name) => {
    const match = emailField(name).exec(email);
    if (!match) {
        throw new Error(`${name} não encontrado em ${EMAIL_BRAND}`);
    }
    return match[2];
};

const themeContext = (css, selector, ringAlpha) => ({
    surfaces: Object.fromEntries(
        ["background", "card", "muted"].map((name) => [
            name,
            readColorToken(css, selector, name),
        ])
    ),
    text: readColorToken(css, selector, "primary-foreground"),
    ringAlpha,
});

const decimal = (value) => String(value).replace(".", ",");

// Rounded down, so a ratio just under the minimum never prints as the minimum itself.
const formatRatio = (ratio) =>
    `${decimal((Math.floor(ratio * PERCENT) / PERCENT).toFixed(2))}:1`;

const formatPairs = (pairs) =>
    pairs.map(
        ({ name, ratio, minimum }) =>
            `  ${name.padEnd(PAIR_NAME_WIDTH)}${formatRatio(ratio).padStart(RATIO_WIDTH)}  mínimo ${decimal(minimum)}  ${ratio >= minimum ? "passa" : "falha"}`
    );

const textTone = (color) => (color.l > MID_LIGHTNESS ? "claro" : "escuro");

const themeValues = (css, selector, color, text) => {
    // A text colour that already passes is written back exactly as the file has it.
    const textValue =
        text.current === text.chosen
            ? readToken(css, selector, "primary-foreground")
            : formatOklch(text.chosen);
    return Object.fromEntries([
        ...COLOR_TOKENS.map((name) => [name, formatOklch(color)]),
        ...TEXT_TOKENS.map((name) => [name, textValue]),
    ]);
};

const rejection = (hex, light) =>
    [
        `brand.primaryColor: ${hex} não passa no contraste do tema claro`,
        ...formatPairs(
            light.measure.pairs.filter(({ ratio, minimum }) => ratio < minimum)
        ),
        light.proposal
            ? `A mais próxima que passa é ${light.proposal.hex}. Troque a cor na etapa Marca do pnpm kickoff e rode de novo.`
            : "Nenhuma variação dessa cor passa com as superfícies atuais do tema.",
    ].join("\n");

const applyColor = (primaryColor, files) => {
    if (!isHexColor(primaryColor)) {
        throw new Error(
            `brand.primaryColor: "${primaryColor}" não está no formato #rrggbb`
        );
    }
    const css = files[GLOBALS_CSS];
    const email = files[EMAIL_BRAND];
    const percent = RING_ALPHA.exec(css)?.[1];
    if (!percent) {
        throw new Error(
            `opacidade do anel de foco não encontrada em ${GLOBALS_CSS}`
        );
    }
    const contexts = [":root", ".dark"].map((selector) =>
        themeContext(css, selector, Number(percent) / PERCENT)
    );
    const [lightContext, darkContext] = contexts;
    const light = resolveLight(primaryColor, lightContext);
    if (light.proposal !== null) {
        throw new Error(rejection(light.hex, light));
    }
    const dark = resolveDark(light.color, darkContext);
    if (!dark) {
        throw new Error(
            `brand.primaryColor: ${light.hex} não tem variação que passe no tema escuro`
        );
    }

    const lines = [];
    let nextCss = css;
    for (const [label, selector, resolved, context] of [
        ["claro", ":root", light, lightContext],
        ["escuro", ".dark", dark, darkContext],
    ]) {
        const text = { current: context.text, chosen: resolved.measure.text };
        nextCss = setTokens(
            nextCss,
            selector,
            themeValues(css, selector, resolved.color, text)
        );
        lines.push(
            `Tema ${label}: ${readToken(css, selector, "primary")} -> ${formatOklch(resolved.color)}, texto ${textTone(text.chosen)}`,
            ...formatPairs(resolved.measure.pairs)
        );
    }

    const oldColor = readEmailField(email, "primaryColor");
    const oldText = readEmailField(email, "primaryTextColor");
    const currentText = isHexColor(oldText) ? hexToOklch(oldText) : undefined;
    const chosenText = pickText(light.color, currentText);
    let textColor = oldText;
    if (chosenText !== currentText) {
        textColor =
            chosenText === LIGHT_TEXT ? EMAIL_WHITE : oklchToHex(chosenText);
    }
    lines.push(`E-mails: ${oldColor} -> ${light.hex}, texto ${textColor}`);

    files[GLOBALS_CSS] = nextCss;
    files[EMAIL_BRAND] = email
        .replace(emailField("primaryColor"), `$1${light.hex}$3`)
        .replace(emailField("primaryTextColor"), `$1${textColor}$3`);
    return lines;
};

const applyRadius = (radius, files) => {
    if (!Object.hasOwn(RADIUS_REM, radius)) {
        throw new Error(
            `brand.radius: ${radius} não é um de ${Object.keys(RADIUS_REM).join(", ")}`
        );
    }
    const before = readToken(files[GLOBALS_CSS], ":root", "radius");
    files[GLOBALS_CSS] = setTokens(files[GLOBALS_CSS], ":root", {
        radius: RADIUS_REM[radius],
    });
    return [`Cantos: ${before} -> ${RADIUS_REM[radius]}`];
};

/** Pure: with any issue, `files` comes back empty so nothing is written by halves. */
export const planBrand = ({ brand, css, email, includeDefaults = false }) => {
    const defaults = createEmptyKickoff().brand;
    const files = { [GLOBALS_CSS]: css, [EMAIL_BRAND]: email };
    const issues = [];
    const notices = [];
    const lines = [];
    const steps = [
        {
            label: "Cor principal",
            value: String(brand.primaryColor),
            fallback: defaults.primaryColor,
            kept: "a cor atual fica",
            apply: applyColor,
        },
        {
            label: "Cantos",
            value: String(brand.radius),
            fallback: defaults.radius,
            kept: "o raio atual fica",
            apply: applyRadius,
        },
    ];
    for (const { label, value, fallback, kept, apply } of steps) {
        if (!includeDefaults && value.toLowerCase() === fallback) {
            notices.push(
                `${label}: ${value} é o padrão do formulário, então ${kept}. Para aplicar assim mesmo: --include-defaults`
            );
            continue;
        }
        try {
            lines.push(...apply(value, files));
        } catch (error) {
            issues.push(error.message);
        }
    }
    return {
        issues,
        notices,
        report: lines.join("\n"),
        files: issues.length > 0 ? {} : files,
    };
};

const toIco = (png) => {
    const header = Buffer.alloc(ICO_HEADER_BYTES);
    header.writeUInt16LE(ICO_TYPE_ICON, ICO_TYPE_OFFSET);
    header.writeUInt16LE(1, ICO_COUNT_OFFSET);
    header.writeUInt8(ICON_SIZE, ICO_WIDTH_OFFSET);
    header.writeUInt8(ICON_SIZE, ICO_HEIGHT_OFFSET);
    header.writeUInt16LE(1, ICO_PLANES_OFFSET);
    header.writeUInt16LE(ICO_DEPTH_BITS, ICO_DEPTH_OFFSET);
    header.writeUInt32LE(png.length, ICO_SIZE_OFFSET);
    header.writeUInt32LE(ICO_HEADER_BYTES, ICO_DATA_OFFSET);
    return Buffer.concat([header, png]);
};

const readLogo = async (sharp, logoPath) => {
    let bytes;
    try {
        bytes = await readFile(logoPath);
    } catch {
        throw new Error(`--logo: não consegui ler ${logoPath}`);
    }
    const { format, width, height } = await sharp(bytes)
        .metadata()
        .catch(() => ({}));
    if (!ICON_FORMATS.includes(format)) {
        throw new Error(`--logo: ${logoPath} não é PNG, JPEG, WebP nem SVG`);
    }
    if (width !== height) {
        throw new Error(
            `--logo: o logo precisa ser quadrado, e ${logoPath} tem ${width}x${height}`
        );
    }
    if (format !== "svg" && width < APPLE_ICON_SIZE) {
        throw new Error(
            `--logo: ${logoPath} tem ${width}x${height}, e o mínimo é ${APPLE_ICON_SIZE}x${APPLE_ICON_SIZE}`
        );
    }
    return bytes;
};

export const buildIcons = async (logoPath) => {
    const { default: sharp } = await import("sharp");
    const bytes = await readLogo(sharp, path.resolve(logoPath));
    const resize = (size) => sharp(bytes).autoOrient().resize(size, size);
    const icon = await resize(ICON_SIZE)
        .toColourspace("srgb")
        .ensureAlpha()
        .png()
        .toBuffer();
    if (icon[PNG_COLOR_TYPE_OFFSET] !== PNG_COLOR_TYPE_RGBA) {
        throw new Error(
            "--logo: o PNG gerado não é RGBA, e o Next não abriria o favicon"
        );
    }
    const appleIcon = await resize(APPLE_ICON_SIZE)
        .flatten({ background: EMAIL_WHITE })
        .toColourspace("srgb")
        .png()
        .toBuffer();
    return {
        [`${APP_ICONS_DIR}/favicon.ico`]: toIco(icon),
        [`${APP_ICONS_DIR}/icon.png`]: icon,
        [`${APP_ICONS_DIR}/apple-icon.png`]: appleIcon,
        [`${WEB_ICONS_DIR}/icon.png`]: icon,
        [`${WEB_ICONS_DIR}/apple-icon.png`]: appleIcon,
    };
};

const readKickoffBrand = async () => {
    const file = path.relative(repoRoot, kickoffFile);
    let raw;
    try {
        raw = await readFile(kickoffFile, "utf8");
    } catch (error) {
        throw new Error(
            error.code === "ENOENT"
                ? `${file} não existe. Rode pnpm kickoff, salve e tente de novo.`
                : `não consegui ler ${file}: ${error.message}`
        );
    }
    let kickoff;
    try {
        kickoff = normalizeKickoff(JSON.parse(raw));
    } catch (error) {
        throw new Error(`${file} não é um JSON válido: ${error.message}`);
    }
    const issues = validateAgainstSchema(schema, kickoff);
    if (issues.length > 0) {
        throw new Error(
            [
                `${file} fora do formato:`,
                ...issues.map((issue) => `  ${issue.path}: ${issue.message}`),
            ].join("\n")
        );
    }
    return { file, brand: kickoff.brand };
};

const differsFromDisk = async ([file, content]) => {
    try {
        const current = await readFile(path.join(repoRoot, file));
        return !current.equals(Buffer.from(content));
    } catch {
        return true;
    }
};

const confirmWrite = async () => {
    const terminal = createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    // On Ctrl+D the interface closes and the question never settles.
    const closed = new Promise((resolve) => {
        terminal.once("close", () => resolve(""));
    });
    try {
        const answer = await Promise.race([
            terminal.question("\nGravar? (s/N) "),
            closed,
        ]);
        return CONFIRMATIONS.includes(answer.trim().toLowerCase());
    } catch {
        return false;
    } finally {
        terminal.close();
    }
};

const writeAll = async (changed) => {
    const written = [];
    for (const [file, content] of changed) {
        try {
            await writeFile(path.join(repoRoot, file), content);
        } catch (error) {
            const missing = changed.slice(written.length).map(([name]) => name);
            throw new Error(
                `falha ao gravar ${file}: ${error.message}\nGravados: ${written.join(", ") || "nenhum"}\nFaltam: ${missing.join(", ")}\nRode de novo para completar.`
            );
        }
        written.push(file);
    }
    return written;
};

const runChecks = (written) => {
    const vitest = (workspace, test) =>
        execFileSync(
            "pnpm",
            ["--filter", workspace, "exec", "vitest", "run", test],
            {
                cwd: repoRoot,
                stdio: "inherit",
                env: { ...process.env, NODE_ENV: "test" },
            }
        );
    try {
        vitest("@repo/design-system", "__tests__/themeContrast.test.ts");
        vitest("app", "__tests__/appIcons.test.ts");
    } catch (error) {
        const reason =
            error.code === "ENOENT"
                ? "não encontrei o pnpm para rodar os testes"
                : "um teste falhou";
        const paths = written.map((file) => `'${file}'`).join(" ");
        throw new Error(
            `Os arquivos foram gravados, mas ${reason}. Para desfazer (descarta também o que não estava commitado neles):\n  git restore ${paths}`
        );
    }
};

const run = async () => {
    let options;
    try {
        options = parseArgs({
            options: {
                logo: { type: "string" },
                "include-defaults": { type: "boolean" },
                yes: { type: "boolean" },
            },
        }).values;
    } catch (error) {
        throw new Error(`${error.message}\n${USAGE}`);
    }

    const { file, brand } = await readKickoffBrand();
    const [css, email] = await Promise.all(
        [GLOBALS_CSS, EMAIL_BRAND].map((name) =>
            readFile(path.join(repoRoot, name), "utf8")
        )
    );
    const plan = planBrand({
        brand,
        css,
        email,
        includeDefaults: options["include-defaults"],
    });
    const issues = [...plan.issues];
    let icons = {};
    if (options.logo !== undefined) {
        // pnpm runs the script at the repo root; a relative path means where the person typed it.
        const from = process.env.INIT_CWD ?? process.cwd();
        try {
            icons = await buildIcons(path.resolve(from, options.logo));
        } catch (error) {
            issues.push(error.message);
        }
    }

    console.info(`Marca de ${file}\n`);
    for (const notice of plan.notices) {
        console.info(notice);
    }
    if (issues.length > 0) {
        throw new Error(`${issues.join("\n\n")}\nNada foi gravado.`);
    }
    if (plan.report) {
        console.info(plan.report);
    }

    const candidates = Object.entries({ ...plan.files, ...icons });
    const differs = await Promise.all(candidates.map(differsFromDisk));
    const changed = candidates.filter((_, index) => differs[index]);
    if (changed.length === 0) {
        console.info("\nNada a mudar.");
        return;
    }
    console.info(
        `\nArquivos que mudam:\n${changed.map(([name]) => `  ${name}`).join("\n")}`
    );

    if (!options.yes) {
        if (!(process.stdin.isTTY && process.stdout.isTTY)) {
            console.info(
                "\nSem terminal interativo, nada foi gravado. Para gravar, repita com --yes."
            );
            return;
        }
        if (!(await confirmWrite())) {
            console.info("Nada foi gravado.");
            return;
        }
    }

    const written = await writeAll(changed);
    console.info(`\nGravados: ${written.length} arquivo(s). Conferindo...`);
    runChecks(written);
};

if (process.argv[1] === import.meta.filename) {
    try {
        await run();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

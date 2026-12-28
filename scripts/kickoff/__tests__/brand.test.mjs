/** biome-ignore-all lint/style/noMagicNumbers: image sides and exit codes are the fixtures of these cases. */
/** biome-ignore-all lint/performance/useTopLevelRegex: each pattern is the expectation of the case that reads it. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { isDeepStrictEqual, promisify } from "node:util";
import sharp from "sharp";
import { buildIcons, planBrand } from "../brand.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..", "..", "..");
const brandScript = path.join(import.meta.dirname, "..", "brand.mjs");
const run = promisify(execFile);
const CSS_FILE = "packages/design-system/styles/globals.css";
const EMAIL_FILE = "packages/email/brand.ts";

const RING_RULE = `:focus-visible:not([aria-invalid="true"], [data-variant="destructive"]) {
    --tw-ring-color: color-mix(in oklab, var(--ring) 70%, transparent);
}
`;

const theme = ({ background, card, muted, primary, foreground }) => `
    /* kept as it is */
    --background: ${background};
    --card: ${card};
    --muted: ${muted};
    --primary: ${primary};
    --primary-foreground: ${foreground};
    --ring: ${primary};
    --chart-1: ${primary};
    --chart-2: oklch(0.62 0.1 195);
    --sidebar-primary: ${primary};
    --sidebar-primary-foreground: ${foreground};
    --sidebar-ring: ${primary};
`;

const css = `:root {${theme({
    background: "oklch(0.985 0.002 264)",
    card: "oklch(1 0 0)",
    muted: "oklch(0.955 0.005 264)",
    primary: "oklch(0.49 0.17 262)",
    foreground: "oklch(0.985 0.003 264)",
})}    --radius: 0.75rem;
}

.dark {${theme({
    background: "oklch(0.165 0.009 264)",
    card: "oklch(0.2 0.01 264)",
    muted: "oklch(0.25 0.011 264)",
    primary: "oklch(0.72 0.13 258)",
    foreground: "oklch(0.18 0.03 264)",
})}}

${RING_RULE}`;

const email = `export const emailBrand = {
    primaryColor: "#2559bf",
    primaryTextColor: "#ffffff",
    backgroundColor: "#f9fafb",
} as const;
`;

const plan = (brand, overrides = {}) =>
    planBrand({
        brand: { primaryColor: "#c60113", radius: "lg", ...brand },
        css,
        email,
        ...overrides,
    });

const changedLines = (previous, current) => {
    const next = current.split("\n");
    return previous.split("\n").filter((line, index) => line !== next[index]);
};

describe("planBrand", () => {
    it("changes the colour tokens of both themes, the radius and nothing else", () => {
        const { issues, files } = plan({});
        const changed = changedLines(css, files[CSS_FILE]).map(
            (line) => line.trim().split(":")[0]
        );
        const colors = [
            "--primary",
            "--ring",
            "--chart-1",
            "--sidebar-primary",
            "--sidebar-ring",
        ];

        assert.deepEqual(issues, []);
        assert.deepEqual(changed, [
            ...colors,
            "--radius",
            "--primary",
            "--ring",
            "--chart-1",
            "--sidebar-primary",
            "--sidebar-ring",
        ]);
        assert.match(files[CSS_FILE], /--radius: 1rem;/);
        assert.match(files[EMAIL_FILE], /primaryColor: "#c60113"/);
        assert.match(files[EMAIL_FILE], /primaryTextColor: "#ffffff"/);
    });

    it("replaces a text colour that no longer passes", () => {
        const darkText = "oklch(0.18 0.03 264)";
        const { files } = plan(
            {},
            {
                css: css.replaceAll("oklch(0.985 0.003 264)", darkText),
                email: email.replace("#ffffff", "#111111"),
            }
        );

        assert.match(
            files[CSS_FILE],
            /--sidebar-primary-foreground: oklch\(0\.985 0\.003 264\);/
        );
        assert.match(files[EMAIL_FILE], /primaryTextColor: "#ffffff"/);
    });

    it("changes nothing the second time", () => {
        const first = plan({}).files;
        const second = plan(
            {},
            { css: first[CSS_FILE], email: first[EMAIL_FILE] }
        ).files;

        assert.deepEqual(second, first);
    });

    it("leaves colour and radius alone on the form defaults", () => {
        const { notices, files } = plan({
            primaryColor: "#18181B",
            radius: "md",
        });

        assert.equal(notices.length, 2);
        assert.equal(files[CSS_FILE], css);
        assert.equal(files[EMAIL_FILE], email);
    });

    it("applies the defaults when asked to", () => {
        const { notices, files } = plan(
            { primaryColor: "#18181b", radius: "md" },
            { includeDefaults: true }
        );

        assert.deepEqual(notices, []);
        assert.match(files[CSS_FILE], /--radius: 0\.625rem;/);
        assert.match(files[EMAIL_FILE], /primaryColor: "#18181b"/);
    });

    it("returns no file for a refused colour and names the closest one", () => {
        const { issues, files } = plan({ primaryColor: "#facc15" });

        assert.deepEqual(files, {});
        assert.match(issues[0], /#7a6202/);
    });

    it("lists every problem at once", () => {
        const { issues, files } = plan({
            primaryColor: "red",
            radius: "huge",
        });

        assert.deepEqual(files, {});
        assert.match(issues[0], /#rrggbb/);
        assert.match(issues[1], /brand\.radius: huge/);
    });

    it("names the missing token", () => {
        const { issues } = plan(
            {},
            { css: css.replaceAll("--sidebar-ring", "--other") }
        );

        assert.match(issues[0], /--sidebar-ring/);
    });
});

const ICON_PATHS = {
    favicon: "apps/app/app/favicon.ico",
    appIcon: "apps/app/app/icon.png",
    appApple: "apps/app/app/apple-icon.png",
    webIcon: "apps/web/app/[locale]/icon.png",
    webApple: "apps/web/app/[locale]/apple-icon.png",
};
const RGBA = 6;
const PNG_COLOR_TYPE_OFFSET = 25;
const ICO_PNG_OFFSET = 22;

describe("buildIcons", () => {
    let dir;
    const image = async (name, width, height, format = "png") => {
        const file = path.join(dir, name);
        await sharp({
            create: { width, height, channels: 3, background: "#808080" },
        })
            .toColourspace("b-w")
            .toFormat(format)
            .toFile(file);
        return file;
    };

    before(async () => {
        dir = await mkdtemp(path.join(tmpdir(), "brand-icons-"));
    });
    after(() => rm(dir, { recursive: true, force: true }));

    it("builds the five files, with an RGBA PNG inside the ICO", async () => {
        const icons = await buildIcons(await image("grey.png", 192, 192));
        const size = async (file) => {
            const { width, height, hasAlpha } = await sharp(
                icons[file]
            ).metadata();
            return [width, height, hasAlpha];
        };

        assert.deepEqual(
            Object.keys(icons).sort(),
            Object.values(ICON_PATHS).sort()
        );
        assert.deepEqual(await size(ICON_PATHS.appIcon), [32, 32, true]);
        assert.deepEqual(await size(ICON_PATHS.webApple), [192, 192, false]);
        assert.equal(
            icons[ICON_PATHS.favicon][ICO_PNG_OFFSET + PNG_COLOR_TYPE_OFFSET],
            RGBA
        );
    });

    it("gives the same bytes twice", async () => {
        const logo = await image("again.png", 256, 256);

        assert.deepEqual(await buildIcons(logo), await buildIcons(logo));
    });

    it("accepts a small SVG", async () => {
        const logo = path.join(dir, "logo.svg");
        await writeFile(
            logo,
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="12"/></svg>'
        );

        assert.ok((await buildIcons(logo))[ICON_PATHS.appApple].length > 0);
    });

    it("refuses what it cannot turn into icons", async () => {
        await assert.rejects(
            buildIcons(await image("wide.png", 300, 200)),
            /300x200/
        );
        await assert.rejects(
            buildIcons(await image("small.png", 100, 100)),
            /mínimo é 192x192/
        );
        await assert.rejects(
            buildIcons(await image("logo.gif", 200, 200, "gif")),
            /não é PNG/
        );
        await assert.rejects(
            buildIcons(path.join(dir, "absent.png")),
            /não consegui ler/
        );
    });
});

// Never passes --yes: that would write into this repository.
describe("kickoff:brand command", () => {
    let dir;
    const readRepo = () =>
        Promise.all(
            [CSS_FILE, EMAIL_FILE].map((file) =>
                readFile(path.join(repoRoot, file), "utf8")
            )
        );
    const command = async (brand) => {
        if (brand) {
            await writeFile(
                path.join(dir, "kickoff.json"),
                JSON.stringify({ version: 3, product: { name: "X" }, brand })
            );
        }
        const snapshot = await readRepo();
        const result = await run("node", [brandScript], {
            env: { ...process.env, KICKOFF_PRODUCT_DIR: dir },
        }).then(
            ({ stdout }) => ({ code: 0, output: stdout }),
            (error) => ({
                code: error.code,
                output: error.stdout + error.stderr,
            })
        );
        return {
            ...result,
            untouched: isDeepStrictEqual(await readRepo(), snapshot),
        };
    };

    before(async () => {
        dir = await mkdtemp(path.join(tmpdir(), "brand-cli-"));
    });
    after(() => rm(dir, { recursive: true, force: true }));

    it("asks for pnpm kickoff when there is no file", async () => {
        const { code, output, untouched } = await command();

        assert.equal(code, 1);
        assert.ok(untouched);
        assert.match(output, /Rode pnpm kickoff/);
    });

    it("exits 1 on a refused colour, with the proposal", async () => {
        const { code, output, untouched } = await command({
            primaryColor: "#facc15",
        });

        assert.equal(code, 1);
        assert.ok(untouched);
        assert.match(output, /#[0-9a-f]{6}\. Troque a cor/);
    });

    it("only shows the plan without a terminal and without --yes", async () => {
        const { code, output, untouched } = await command({
            primaryColor: "#c60113",
        });

        assert.equal(code, 0);
        assert.ok(untouched);
        assert.match(output, /nada foi gravado|Nada a mudar/i);
    });
});

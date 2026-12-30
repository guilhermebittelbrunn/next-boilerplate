/** biome-ignore-all lint/style/noMagicNumbers: image sides, exit codes and pixel offsets are the fixtures of these cases. */
/** biome-ignore-all lint/performance/useTopLevelRegex: each pattern is the expectation of the case that reads it. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
    chmod,
    cp,
    mkdir,
    mkdtemp,
    readFile,
    realpath,
    rm,
    symlink,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import sharp from "sharp";
import { buildIcons } from "../brand.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..", "..", "..");
const CSS_FILE = "packages/design-system/styles/globals.css";
const EMAIL_FILE = "packages/email/brand.ts";
const APP_ICON = "apps/app/app/icon.png";
const ICON_FILES = [
    "apps/app/app/favicon.ico",
    APP_ICON,
    "apps/app/app/apple-icon.png",
    "apps/web/app/[locale]/icon.png",
    "apps/web/app/[locale]/apple-icon.png",
];
const FAKE_TERMINAL =
    "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true";

const tokens = (primary, foreground, surfaces) => `
    --background: ${surfaces[0]};
    --card: ${surfaces[1]};
    --muted: ${surfaces[2]};
    --primary: ${primary};
    --primary-foreground: ${foreground};
    --ring: ${primary};
    --chart-1: ${primary};
    --sidebar-primary: ${primary};
    --sidebar-primary-foreground: ${foreground};
    --sidebar-ring: ${primary};
`;

const CSS = `:root {${tokens("oklch(0.49 0.17 262)", "oklch(0.985 0.003 264)", [
    "oklch(0.985 0.002 264)",
    "oklch(1 0 0)",
    "oklch(0.955 0.005 264)",
])}    --radius: 0.75rem;
}

.dark {${tokens("oklch(0.72 0.13 258)", "oklch(0.18 0.03 264)", [
    "oklch(0.165 0.009 264)",
    "oklch(0.2 0.01 264)",
    "oklch(0.25 0.011 264)",
])}}

:focus-visible:not([aria-invalid="true"], [data-variant="destructive"]) {
    --tw-ring-color: color-mix(in oklab, var(--ring) 70%, transparent);
}
`;

const EMAIL = `export const emailBrand = {
    primaryColor: "#2559bf",
    primaryTextColor: "#ffffff",
} as const;
`;

const ORIGINAL_ICON = "original icon";

// The command writes into the repository that holds it, so each case runs a copy.
describe(
    "kickoff:brand writing",
    { skip: process.platform === "win32" },
    () => {
        let base;
        let root;
        let logo;

        const read = (file) => readFile(path.join(root, file), "utf8");
        const bytes = (files) =>
            Promise.all(files.map((file) => readFile(path.join(root, file))));
        const checks = () =>
            readFile(path.join(root, "pnpm.log"), "utf8").then(
                (log) => log.trim().split("\n"),
                () => []
            );
        const kickoff = (brand) =>
            writeFile(
                path.join(root, "docs/product/kickoff.json"),
                JSON.stringify({
                    version: 3,
                    product: { name: "X" },
                    brand: { primaryColor: "#c60113", radius: "lg", ...brand },
                })
            );

        const command = (args = [], { answer, env = {} } = {}) =>
            new Promise((resolve) => {
                const terminal = answer !== undefined;
                const child = spawn(
                    process.execPath,
                    [
                        ...(terminal ? ["--import", FAKE_TERMINAL] : []),
                        path.join(root, "scripts/kickoff/brand.mjs"),
                        ...args,
                    ],
                    {
                        env: {
                            PATH: path.join(root, "bin"),
                            KICKOFF_PRODUCT_DIR: path.join(
                                root,
                                "docs/product"
                            ),
                            ...env,
                        },
                    }
                );
                let output = "";
                let answered = false;
                const collect = (chunk) => {
                    output += chunk;
                    if (
                        terminal &&
                        !answered &&
                        output.includes("Gravar? (s/N)")
                    ) {
                        answered = true;
                        child.stdin.end(answer);
                    }
                };
                child.stdout.on("data", collect);
                child.stderr.on("data", collect);
                child.on("close", (code) => resolve({ code, output }));
            });

        before(async () => {
            base = await realpath(
                await mkdtemp(path.join(tmpdir(), "brand-write-"))
            );
            logo = path.join(base, "logo.svg");
            await writeFile(
                logo,
                '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#0a7"/></svg>'
            );
        });
        after(() => rm(base, { recursive: true, force: true }));

        beforeEach(async () => {
            root = await mkdtemp(path.join(base, "repo-"));
            for (const file of [
                CSS_FILE,
                EMAIL_FILE,
                ...ICON_FILES,
                "bin/pnpm",
            ]) {
                await mkdir(path.dirname(path.join(root, file)), {
                    recursive: true,
                });
            }
            await mkdir(path.join(root, "docs/product"), { recursive: true });
            await cp(
                path.join(repoRoot, "scripts/kickoff"),
                path.join(root, "scripts/kickoff"),
                {
                    recursive: true,
                    filter: (source) => !source.includes("__tests__"),
                }
            );
            await symlink(
                path.join(repoRoot, "node_modules"),
                path.join(root, "node_modules")
            );
            await writeFile(path.join(root, CSS_FILE), CSS);
            await writeFile(path.join(root, EMAIL_FILE), EMAIL);
            for (const file of ICON_FILES) {
                await writeFile(path.join(root, file), ORIGINAL_ICON);
            }
            await writeFile(
                path.join(root, "bin/pnpm"),
                `#!/bin/sh\necho "$@" >> "${root}/pnpm.log"\nexit \${FAKE_PNPM_EXIT:-0}\n`
            );
            await chmod(path.join(root, "bin/pnpm"), 0o755);
            await kickoff();
        });

        it("writes colour, radius and icons with --yes, then runs both checks", async () => {
            const { code, output } = await command(["--yes", "--logo", logo]);

            assert.equal(code, 0, output);
            assert.match(output, /Gravados: 7 arquivo\(s\)/);
            assert.match(await read(CSS_FILE), /--radius: 1rem;/);
            assert.match(await read(EMAIL_FILE), /primaryColor: "#c60113"/);
            for (const file of ICON_FILES) {
                assert.notEqual(await read(file), ORIGINAL_ICON, file);
            }
            const ran = await checks();
            assert.equal(ran.length, 2);
            assert.match(ran[0], /themeContrast\.test\.ts/);
            assert.match(ran[1], /appIcons\.test\.ts/);
        });

        it("leaves the icons alone without --logo", async () => {
            const { code } = await command(["--yes"]);

            assert.equal(code, 0);
            for (const file of ICON_FILES) {
                assert.equal(await read(file), ORIGINAL_ICON, file);
            }
        });

        it("has nothing to change on the second run and does not ask", async () => {
            const files = [CSS_FILE, EMAIL_FILE, ...ICON_FILES];
            await command(["--yes", "--logo", logo]);
            const first = await bytes(files);

            const { code, output } = await command(["--logo", logo], {
                answer: "s\n",
            });

            assert.equal(code, 0);
            assert.match(output, /Nada a mudar/);
            assert.doesNotMatch(output, /Gravar\?/);
            assert.deepEqual(await bytes(files), first);
            assert.equal((await checks()).length, 2);
        });

        for (const answer of ["s\n", "sim\n", " S \n"]) {
            it(`writes when the answer is ${JSON.stringify(answer)}`, async () => {
                const { code, output } = await command([], { answer });

                assert.equal(code, 0, output);
                assert.match(await read(EMAIL_FILE), /#c60113/);
            });
        }

        for (const answer of ["\n", "n\n", "yes\n", ""]) {
            it(`writes nothing when the answer is ${JSON.stringify(answer)}`, async () => {
                const { code, output } = await command([], { answer });

                assert.equal(code, 0, output);
                assert.match(output, /Nada foi gravado/);
                assert.equal(await read(CSS_FILE), CSS);
                assert.equal(await read(EMAIL_FILE), EMAIL);
                assert.deepEqual(await checks(), []);
            });
        }

        it("refuses colour and logo together, listing both, even with --yes", async () => {
            const wide = path.join(base, "wide.png");
            await sharp({
                create: {
                    width: 30,
                    height: 20,
                    channels: 3,
                    background: "#000000",
                },
            })
                .png()
                .toFile(wide);
            await kickoff({ primaryColor: "#facc15" });

            const { code, output } = await command(["--yes", "--logo", wide]);

            assert.equal(code, 1);
            assert.match(output, /brand\.primaryColor: #facc15/);
            assert.match(output, /30x20/);
            assert.match(output, /Nada foi gravado/);
            assert.equal(await read(CSS_FILE), CSS);
        });

        it("writes nothing when the colour passes and the logo is refused", async () => {
            const { code } = await command([
                "--yes",
                "--logo",
                path.join(base, "absent.png"),
            ]);

            assert.equal(code, 1);
            assert.equal(await read(CSS_FILE), CSS);
            assert.equal(await read(EMAIL_FILE), EMAIL);
        });

        it("resolves a relative --logo from where the person typed it", async () => {
            const { code, output } = await command(
                ["--yes", "--logo", "logo.svg"],
                {
                    env: { INIT_CWD: base },
                }
            );

            assert.equal(code, 0, output);
            assert.notEqual(await read(APP_ICON), ORIGINAL_ICON);
        });

        for (const color of ["", "red", "#fff"]) {
            it(`names the field when the colour is ${JSON.stringify(color)}`, async () => {
                await kickoff({ primaryColor: color });

                const { code, output } = await command(["--yes"]);

                assert.equal(code, 1);
                assert.match(output, /brand\.primaryColor/);
                assert.doesNotMatch(output, /\n\s+at /);
                assert.equal(await read(CSS_FILE), CSS);
            });
        }

        for (const [content, expected] of [
            ["{ broken", /não é um JSON válido/],
            [JSON.stringify({ version: 99 }), /fora do formato|JSON válido/],
        ]) {
            it(`refuses the kickoff file ${content}`, async () => {
                await writeFile(
                    path.join(root, "docs/product/kickoff.json"),
                    content
                );

                const { code, output } = await command(["--yes"]);

                assert.equal(code, 1);
                assert.match(output, expected);
                assert.doesNotMatch(output, /\n\s+at /);
            });
        }

        it("prints the usage on an unknown flag", async () => {
            const { code, output } = await command(["--force"]);

            assert.equal(code, 1);
            assert.match(output, /Uso: pnpm kickoff:brand/);
        });

        it("exits 1 with the undo command when a check fails", async () => {
            const { code, output } = await command(["--yes"], {
                env: { FAKE_PNPM_EXIT: "1" },
            });

            assert.equal(code, 1);
            assert.match(output, /um teste falhou/);
            assert.match(output, /descarta também o que não estava commitado/);
            assert.ok(
                output.includes(`git restore '${CSS_FILE}' '${EMAIL_FILE}'`),
                output
            );
        });

        it("says pnpm is missing instead of blaming a test", async () => {
            await rm(path.join(root, "bin/pnpm"));

            const { code, output } = await command(["--yes"]);

            assert.equal(code, 1);
            assert.match(output, /não encontrei o pnpm/);
            assert.doesNotMatch(output, /um teste falhou/);
        });

        it(
            "lists what was written and what is missing when a write fails",
            {
                skip: process.getuid?.() === 0,
            },
            async () => {
                await chmod(path.join(root, EMAIL_FILE), 0o444);

                const { code, output } = await command(["--yes"]);

                assert.equal(code, 1);
                assert.match(
                    output,
                    new RegExp(`falha ao gravar ${EMAIL_FILE}`)
                );
                assert.ok(output.includes(`Gravados: ${CSS_FILE}`), output);
                assert.ok(output.includes(`Faltam: ${EMAIL_FILE}`), output);
                assert.deepEqual(await checks(), []);
            }
        );

        it("does not load what an SVG logo points to", async () => {
            const red = path.join(base, "red.png");
            await sharp({
                create: {
                    width: 200,
                    height: 200,
                    channels: 3,
                    background: "#ff0000",
                },
            })
                .png()
                .toFile(red);
            const outside = path.join(base, "outside.svg");
            await writeFile(
                outside,
                `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><image href="file://${red}" width="32" height="32"/></svg>`
            );

            const icons = await buildIcons(outside);
            const { data } = await sharp(icons[APP_ICON])
                .raw()
                .toBuffer({ resolveWithObject: true });

            assert.ok(data.every((channel) => channel === 0));
        });
    }
);

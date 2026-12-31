import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    chmodSync,
    cpSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "../../..");
const cli = path.join(root, "scripts/unused/cli.mjs");
const fixtures = [];
const UNUSED_DEPENDENCY_LINE = /left-pad\s+apps\/web\/package\.json/;
const REMOVE_INSTRUCTION = /pnpm --filter <workspace> remove/;
const UNDECLARED_IMPORT_LINE = /@repo\/lib\s+apps\/web\/index\.ts/;
const ORPHAN_EXPORT = /forgotten/;
const ANY_INSTRUCTION = /pnpm --filter <workspace>/;
const DEV_ONLY_IMPORT_LINE = /left-pad\s+apps\/web\/index\.ts/;
const PROMOTE_INSTRUCTION = /--save-prod/;
const UNKNOWN_BINARY_LINE = /some-missing-cli\s+apps\/web\/package\.json/;
const BROKEN_IMPORT_LINE = /\.\/missing\s+apps\/web\/index\.ts/;
const DID_NOT_START = /não iniciou .*Rode pnpm install/;
const INTERRUPTED = /foi interrompido \(SIGKILL\)/;
const EXECUTABLE = 0o755;

after(() => {
    for (const fixture of fixtures) {
        rmSync(fixture, { recursive: true, force: true });
    }
});

function write(dir, file, content) {
    const target = path.join(dir, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(
        target,
        typeof content === "string" ? content : JSON.stringify(content)
    );
}

function monorepo({ webDependencies, webSource, config, webManifest } = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), "unused-gate-"));
    fixtures.push(dir);
    cpSync(path.join(root, "knip.jsonc"), path.join(dir, "knip.jsonc"));
    if (config !== undefined) {
        write(dir, "knip.jsonc", config);
    }
    write(dir, "package.json", { name: "fixture", private: true });
    write(
        dir,
        "pnpm-workspace.yaml",
        'packages:\n  - "apps/*"\n  - "packages/*"\n'
    );
    write(dir, "packages/lib/package.json", {
        name: "@repo/lib",
        private: true,
        exports: { ".": "./index.ts" },
    });
    write(dir, "packages/lib/index.ts", "export const greeting = 'hi';\n");
    write(dir, "apps/web/package.json", {
        name: "web",
        private: true,
        dependencies: webDependencies ?? { "@repo/lib": "workspace:*" },
        ...webManifest,
    });
    write(
        dir,
        "apps/web/index.ts",
        webSource ??
            'import { greeting } from "@repo/lib";\nconsole.info(greeting);\n'
    );
    return dir;
}

function unused(dir, script = cli) {
    const { status, stdout, stderr } = spawnSync(process.execPath, [script], {
        cwd: dir,
        encoding: "utf8",
    });
    return { status, output: `${stdout}${stderr}` };
}

describe("pnpm unused", () => {
    it("passes a clean monorepo", () => {
        const { status, output } = unused(monorepo());

        assert.equal(status, 0, output);
    });

    it("fails on a dependency nobody imports, naming it and the fix", () => {
        const { status, output } = unused(
            monorepo({
                webDependencies: {
                    "@repo/lib": "workspace:*",
                    "left-pad": "1.3.0",
                },
            })
        );

        assert.equal(status, 1, output);
        assert.match(output, UNUSED_DEPENDENCY_LINE);
        assert.match(output, REMOVE_INSTRUCTION);
    });

    it("fails on a workspace package imported without being declared", () => {
        const { status, output } = unused(monorepo({ webDependencies: {} }));

        assert.equal(status, 1, output);
        assert.match(output, UNDECLARED_IMPORT_LINE);
    });

    it("only warns about an export nobody uses", () => {
        const dir = monorepo();
        write(
            dir,
            "packages/lib/index.ts",
            'export { greeting } from "./greeting";\n'
        );
        write(
            dir,
            "packages/lib/greeting.ts",
            "export const greeting = 'hi';\nexport const forgotten = 1;\n"
        );

        const { status, output } = unused(dir);

        assert.equal(status, 0, output);
        assert.match(output, ORPHAN_EXPORT);
    });

    it("fails on a devDependency imported by production code and says how to promote it", () => {
        const { status, output } = unused(
            monorepo({
                webSource:
                    'import { greeting } from "@repo/lib";\nimport pad from "left-pad";\nconsole.info(pad(greeting, 4));\n',
                webManifest: { devDependencies: { "left-pad": "1.3.0" } },
            })
        );

        assert.equal(status, 1, output);
        assert.match(output, DEV_ONLY_IMPORT_LINE);
        assert.match(output, PROMOTE_INSTRUCTION);
    });

    it("fails on a script that calls a binary no package provides", () => {
        const { status, output } = unused(
            monorepo({
                webManifest: { scripts: { build: "some-missing-cli --all" } },
            })
        );

        assert.equal(status, 1, output);
        assert.match(output, UNKNOWN_BINARY_LINE);
    });

    it("fails on an import that resolves to no file", () => {
        const { status, output } = unused(
            monorepo({
                webSource:
                    'import { greeting } from "@repo/lib";\nimport "./missing";\nconsole.info(greeting);\n',
            })
        );

        assert.equal(status, 1, output);
        assert.match(output, BROKEN_IMPORT_LINE);
    });

    it("says to install when Knip is not there", () => {
        const dir = monorepo();
        const copy = path.join(dir, "scripts/unused/cli.mjs");
        write(dir, "scripts/unused/cli.mjs", readFileSync(cli, "utf8"));

        const { status, output } = unused(dir, copy);

        assert.equal(status, 2, output);
        assert.match(output, DID_NOT_START);
    });

    it("does not pass when Knip is killed halfway", () => {
        const dir = monorepo();
        const copy = path.join(dir, "scripts/unused/cli.mjs");
        write(dir, "scripts/unused/cli.mjs", readFileSync(cli, "utf8"));
        write(dir, "node_modules/.bin/knip", "#!/bin/sh\nkill -9 $$\n");
        chmodSync(path.join(dir, "node_modules/.bin/knip"), EXECUTABLE);

        const { status, output } = unused(dir, copy);

        assert.equal(status, 2, output);
        assert.match(output, INTERRUPTED);
    });

    it("does not pass a configuration it cannot read", () => {
        const { status, output } = unused(monorepo({ config: "{ nope" }));

        assert.equal(status, 2, output);
        assert.doesNotMatch(output, ANY_INSTRUCTION);
    });
});

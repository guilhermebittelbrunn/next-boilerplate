import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { readAppEnv } from "../envFiles.mjs";

const root = mkdtempSync(path.join(tmpdir(), "env-doctor-"));
const dir = path.join(root, "apps/app");
mkdirSync(dir, { recursive: true });

const write = (name, lines) =>
    writeFileSync(path.join(dir, name), `${lines.join("\n")}\n`);

write(".env", [
    'FROM_ENV="env"',
    'SHARED="env"',
    'BASE="abc"',
    'REFERENCE="$BASE/x"',
    'EMPTY=""',
    'BLANK="   "',
    'PADDED=" value"',
    'DOCTOR_TERMINAL="from-file"',
]);
write(".env.local", ['SHARED="local"']);
write(".env.development", ['ONLY_DEVELOPMENT="1"']);
write(".env.production", ['ONLY_PRODUCTION="1"']);

after(() => rmSync(root, { recursive: true, force: true }));

const read = (options) => readAppEnv({ app: "app", root, ...options });

describe("readAppEnv", () => {
    it("follows the Next precedence in development", () => {
        const { files, values } = read({ production: false });

        assert.deepEqual(files, [
            "apps/app/.env.local",
            "apps/app/.env.development",
            "apps/app/.env",
        ]);
        assert.equal(values.SHARED, "local");
        assert.equal(values.ONLY_DEVELOPMENT, "1");
        assert.equal(values.ONLY_PRODUCTION, undefined);
    });

    it("swaps the mode file in production", () => {
        const { values } = read({ production: true });

        assert.equal(values.ONLY_PRODUCTION, "1");
        assert.equal(values.ONLY_DEVELOPMENT, undefined);
    });

    it("expands references, drops blank values and keeps outer spaces", () => {
        const { values } = read({ production: false });

        assert.equal(values.REFERENCE, "abc/x");
        assert.equal("EMPTY" in values, false);
        assert.equal("BLANK" in values, false);
        assert.equal(values.PADDED, " value");
    });

    it("ignores the terminal and leaves it untouched", () => {
        process.env.DOCTOR_TERMINAL = "from-terminal";
        const { values } = read({ production: false });
        const fromFile = read({ file: path.join(dir, ".env") }).values;

        assert.equal(values.DOCTOR_TERMINAL, "from-file");
        assert.equal(fromFile.DOCTOR_TERMINAL, "from-file");
        assert.equal(process.env.DOCTOR_TERMINAL, "from-terminal");
        assert.equal(process.env.SHARED, undefined);
        Reflect.deleteProperty(process.env, "DOCTOR_TERMINAL");
    });

    it("reads only the given file", () => {
        const { files, values } = read({ file: path.join(dir, ".env.local") });

        assert.deepEqual(files, ["apps/app/.env.local"]);
        assert.deepEqual(values, { SHARED: "local" });
    });
});

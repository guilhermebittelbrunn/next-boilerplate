import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = "turbo/generators/crud/fixtures";
const maxFileListBytes = 67_108_864;
const ignored = new Set([
    "node_modules",
    ".turbo",
    ".next",
    "coverage",
    "dist",
]);

class CheckError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

function run(cwd, command, args, expected = 0) {
    console.log(`\n> ${command} ${args.join(" ")}`);
    const { status } = spawnSync(command, args, { cwd, stdio: "inherit" });
    if (status !== expected) {
        throw new CheckError(
            `${command} ${args.join(" ")} exited with ${status}, expected ${expected}`,
            status || 1
        );
    }
}

function copyRepository(target) {
    const { status, stdout } = spawnSync(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        { cwd: root, encoding: "utf8", maxBuffer: maxFileListBytes }
    );
    if (status !== 0) {
        throw new CheckError("git ls-files failed", status || 1);
    }
    for (const file of stdout.split("\0").filter(Boolean)) {
        const source = join(root, file);
        if (!existsSync(source)) {
            continue;
        }
        const destination = join(target, file);
        mkdirSync(dirname(destination), { recursive: true });
        copyFileSync(source, destination);
    }
}

function snapshot(directory, hashes = []) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (ignored.has(entry.name)) {
            continue;
        }
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            snapshot(path, hashes);
        } else if (entry.isFile()) {
            const hash = createHash("sha256").update(readFileSync(path));
            hashes.push(`${path} ${hash.digest("hex")}`);
        }
    }
    return hashes;
}

/** A fork that already has a `product` would refuse the fixture under its own name. */
function writeAnswers(target, name) {
    const answers = JSON.parse(
        readFileSync(join(root, fixtures, `${name}.json`), "utf8")
    );
    for (const form of ["singular", "plural"]) {
        const [initial, ...rest] = answers[form];
        answers[form] = `trial${initial.toUpperCase()}${rest.join("")}`;
        for (const labels of Object.values(answers.labels)) {
            labels[form] = `Trial ${labels[form].toLowerCase()}`;
        }
    }
    const path = join(target, "node_modules", `crud-check-${name}.json`);
    writeFileSync(path, JSON.stringify(answers));
    return path;
}

const copy = mkdtempSync(join(tmpdir(), "crud-check-"));
const generate = (name, expected) =>
    run(copy, "pnpm", ["crud", "--args", writeAnswers(copy, name)], expected);

try {
    copyRepository(copy);
    run(copy, "pnpm", ["install", "--frozen-lockfile", "--prefer-offline"]);
    generate("product");
    generate("category");
    run(copy, "pnpm", ["turbo", "run", "lint", "typecheck", "test"]);

    const before = snapshot(copy).sort().join("\n");
    generate("product", 1);
    if (snapshot(copy).sort().join("\n") !== before) {
        throw new CheckError("The refused second run changed files", 1);
    }
    console.log("\ncrud:check passed");
} catch (error) {
    console.error(`\ncrud:check failed: ${error.message}`);
    process.exitCode = error.status ?? 1;
} finally {
    rmSync(copy, { recursive: true, force: true });
}

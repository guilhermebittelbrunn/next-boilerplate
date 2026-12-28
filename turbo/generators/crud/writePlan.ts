import { execFileSync } from "node:child_process";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";

export type Plan = {
    created: Map<string, string>;
    updated: Map<string, string>;
};

const BIOME = join(
    __dirname,
    "..",
    "..",
    "..",
    "node_modules",
    ".bin",
    "biome"
);
const BIOME_ROOT = join(__dirname, "..", "..", "..");

const TYPESCRIPT_FILE = /\.tsx?$/;

/** Formats only: Biome exits with 0 even when lint errors are left, which the gates catch. */
function format(path: string, content: string): string {
    const formatted = execFileSync(
        BIOME,
        ["check", "--write", `--stdin-file-path=${path}`],
        {
            cwd: BIOME_ROOT,
            input: content,
            encoding: "utf8",
            stdio: ["pipe", "pipe", "pipe"],
        }
    );
    if (!formatted.trim()) {
        throw new Error(`${path}: the formatter returned nothing`);
    }
    return formatted;
}

function assertParses(path: string, content: string): void {
    if (!TYPESCRIPT_FILE.test(path)) {
        return;
    }
    const { diagnostics } = ts.transpileModule(content, {
        fileName: path,
        reportDiagnostics: true,
        compilerOptions: {
            jsx: ts.JsxEmit.Preserve,
            target: ts.ScriptTarget.ESNext,
        },
    });
    if (diagnostics?.length) {
        throw new Error(`${path}: the generated code does not parse`);
    }
}

const prepare = (files: Map<string, string>) =>
    new Map(
        [...files].map(([path, content]) => {
            const formatted = format(path, content);
            assertParses(path, formatted);
            return [path, formatted];
        })
    );

/** The highest folder that does not exist yet, which is what a rollback removes. */
function firstMissingFolder(folder: string): string | undefined {
    if (existsSync(folder)) {
        return;
    }
    return firstMissingFolder(dirname(folder)) ?? folder;
}

/** Writes every file or none: a failure restores what was there before. */
export function writePlan(root: string, { created, updated }: Plan): void {
    const newContent = prepare(created);
    const changedContent = prepare(updated);
    const originals = new Map(
        [...changedContent.keys()].map((path) => [
            path,
            readFileSync(join(root, path), "utf8"),
        ])
    );
    const written: string[] = [];

    try {
        for (const [path, content] of newContent) {
            const target = join(root, path);
            const folder = firstMissingFolder(dirname(target));
            if (folder) {
                written.push(folder);
            }
            mkdirSync(dirname(target), { recursive: true });
            if (existsSync(target)) {
                throw new Error(`${path} already exists`);
            }
            written.push(target);
            writeFileSync(target, content, { flag: "wx" });
        }
        for (const [path, content] of changedContent) {
            writeFileSync(join(root, path), content);
        }
    } catch (error) {
        for (const path of written.reverse()) {
            rmSync(path, { recursive: true, force: true });
        }
        for (const [path, content] of originals) {
            if (readFileSync(join(root, path), "utf8") !== content) {
                writeFileSync(join(root, path), content);
            }
        }
        throw error;
    }
}

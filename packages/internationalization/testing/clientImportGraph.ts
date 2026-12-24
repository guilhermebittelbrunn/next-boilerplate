import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

const PACKAGES_DIR = resolve(__dirname, "../..");
const TRANSLATIONS_DIR = join(
    PACKAGES_DIR,
    "internationalization/translations",
    sep
);
const SOURCE_FILE = /\.tsx?$/;
const JS_EXTENSION = /\.js$/;
const NON_CODE_IMPORT = /\.(css|svg|png|jpe?g|webp|json|woff2?)$/;
const SKIPPED_DIRS = new Set(["node_modules", ".next", ".turbo", "__tests__"]);

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
            return SKIPPED_DIRS.has(entry.name) ? [] : sourceFiles(path);
        }
        return SOURCE_FILE.test(entry.name) ? [path] : [];
    });
}

function parse(file: string): ts.SourceFile {
    return ts.createSourceFile(
        file,
        readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest
    );
}

function isClientModule(source: ts.SourceFile): boolean {
    const [first] = source.statements;
    return Boolean(
        first &&
            ts.isExpressionStatement(first) &&
            ts.isStringLiteral(first.expression) &&
            first.expression.text === "use client"
    );
}

/** `import type` and `{ type A }` lists are erased by the build, so they carry no code. */
function isTypeOnly(
    node: ts.ImportDeclaration | ts.ExportDeclaration
): boolean {
    if (ts.isExportDeclaration(node)) {
        const clause = node.exportClause;
        return (
            node.isTypeOnly ||
            Boolean(
                clause &&
                    ts.isNamedExports(clause) &&
                    clause.elements.every((element) => element.isTypeOnly)
            )
        );
    }
    const clause = node.importClause;
    if (!clause) {
        return false;
    }
    const bindings = clause.namedBindings;
    return (
        clause.isTypeOnly ||
        Boolean(
            !clause.name &&
                bindings &&
                ts.isNamedImports(bindings) &&
                bindings.elements.every((element) => element.isTypeOnly)
        )
    );
}

function valueImports(source: ts.SourceFile): string[] {
    const specifiers: string[] = [];
    const visit = (node: ts.Node) => {
        if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
        ) {
            if (!isTypeOnly(node)) {
                specifiers.push(node.moduleSpecifier.text);
            }
        } else if (
            ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
            const [argument] = node.arguments;
            if (argument && ts.isStringLiteralLike(argument)) {
                specifiers.push(argument.text);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return specifiers;
}

function packageTarget(specifier: string): string {
    const [, name, ...rest] = specifier.split("/");
    const packageDir = join(PACKAGES_DIR, name);
    const manifest = JSON.parse(
        readFileSync(join(packageDir, "package.json"), "utf8")
    );
    const subpath = rest.length ? `./${rest.join("/")}` : ".";
    const exported = manifest.exports?.[subpath];
    return join(
        packageDir,
        typeof exported === "string" ? exported : rest.join("/")
    );
}

/** `null` for third-party modules and assets; a local import that does not resolve throws. */
function resolveImport(
    specifier: string,
    from: string,
    appDir: string
): string | null {
    let target: string;
    if (specifier.startsWith(".")) {
        target = resolve(dirname(from), specifier);
    } else if (specifier.startsWith("@/")) {
        target = join(appDir, specifier.slice(2));
    } else if (specifier.startsWith("@repo/")) {
        target = packageTarget(specifier);
    } else {
        return null;
    }
    if (NON_CODE_IMPORT.test(target)) {
        return null;
    }
    const base = target.replace(JS_EXTENSION, "");
    const found = [
        target,
        `${base}.ts`,
        `${base}.tsx`,
        join(target, "index.ts"),
        join(target, "index.tsx"),
    ].find((path) => existsSync(path) && statSync(path).isFile());
    if (!found) {
        throw new Error(`Cannot resolve "${specifier}" imported by ${from}`);
    }
    return found;
}

/** Client files of the app, plus those outside it that its server files mount. */
function clientRoots(appDir: string): string[] {
    const files = new Set(sourceFiles(appDir));
    const roots: string[] = [];
    for (const file of files) {
        const source = parse(file);
        if (isClientModule(source)) {
            roots.push(file);
            continue;
        }
        for (const specifier of valueImports(source)) {
            const target = resolveImport(specifier, file, appDir);
            if (target && !target.startsWith(TRANSLATIONS_DIR)) {
                files.add(target);
            }
        }
    }
    return roots;
}

/** From the client file that started the walk down to `file`. */
function chainTo(
    file: string,
    importedBy: ReadonlyMap<string, string | null>
): string[] {
    const chain: string[] = [];
    for (
        let step: string | null | undefined = file;
        step;
        step = importedBy.get(step)
    ) {
        chain.unshift(step);
    }
    return chain;
}

/**
 * Walks every value import reachable from the `"use client"` files an app renders and returns
 * the chains that end in `translations/`, which would ship every language to the browser.
 */
export function findTranslationImports(appDir: string) {
    const roots = clientRoots(appDir);
    const importedBy = new Map<string, string | null>(
        roots.map((root) => [root, null])
    );
    const queue = [...roots];
    const chains: string[] = [];
    const repoDir = dirname(PACKAGES_DIR);

    for (let file = queue.shift(); file; file = queue.shift()) {
        for (const specifier of valueImports(parse(file))) {
            const target = resolveImport(specifier, file, appDir);
            if (!target) {
                continue;
            }
            if (target.startsWith(TRANSLATIONS_DIR)) {
                chains.push(
                    [...chainTo(file, importedBy), target]
                        .map((path) => relative(repoDir, path))
                        .join(" -> ")
                );
            } else if (!importedBy.has(target)) {
                importedBy.set(target, file);
                queue.push(target);
            }
        }
    }

    return { clientFiles: roots.length, chains };
}

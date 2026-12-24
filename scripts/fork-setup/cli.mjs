import { execFile } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs, promisify } from "node:util";
import { normalizeKickoff, PRODUCT_DIR } from "../kickoff/documents.mjs";
import { validateAgainstSchema } from "../kickoff/validate.mjs";
import {
    CORE_REPOSITORY,
    coreRemoteNames,
    isCoreCheckout,
    parseRemotes,
} from "./core.mjs";
import {
    APPS,
    buildPlan,
    firebaseDefaultProject,
    firebaseProjectIssue,
} from "./plan.mjs";

const run = promisify(execFile);

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const schemaFile = path.join(
    import.meta.dirname,
    "..",
    "kickoff",
    "kickoff.schema.json"
);

// The files Next and the E2E stack read in development.
const ENV_FILES = [
    ".env",
    ".env.local",
    ".env.development",
    ".env.development.local",
];
const GIT_OUTPUT_LIMIT_BYTES = 33_554_432;
const ACTION_WIDTH = 8;
const PATH_WIDTH = 21;
const SPECS_DIR = "specs/features";
const RAW_DIFF_LINE = /^::?.* ([0-9a-f]{40,}) [A-Z]+\t(.+)$/;
const YES = ["s", "sim", "y", "yes"];

const USAGE = `Uso: pnpm fork:setup [opções]
  --firebase-project <id>  troca o projeto padrão do .firebaserc
  --clear-core-specs       remove de specs/features/ as specs herdadas do core
  --yes                    grava sem perguntar`;

class SetupError extends Error {}

const git = async (root, ...args) => {
    const { stdout } = await run("git", ["-C", root, ...args], {
        maxBuffer: GIT_OUTPUT_LIMIT_BYTES,
    });
    return stdout;
};

const readIfExists = async (file) => {
    try {
        return await readFile(file, "utf8");
    } catch (error) {
        if (error.code === "ENOENT") {
            return null;
        }
        throw error;
    }
};

const listDir = async (dir) => {
    try {
        return await readdir(dir);
    } catch (error) {
        if (error.code === "ENOENT") {
            return [];
        }
        throw error;
    }
};

export const readRemotes = async (root) => {
    try {
        return parseRemotes(await git(root, "remote", "-v"));
    } catch {
        // Unreadable remotes could belong to the core, so only a copy without a
        // repository goes on.
        if (existsSync(path.join(root, ".git"))) {
            throw new SetupError(
                "Os remotos do Git não puderam ser lidos, então não dá para saber se este é o core. Nada foi alterado. Rode git remote -v, corrija o erro e tente de novo."
            );
        }
        return [];
    }
};

const isReadmeDirty = async (root) => {
    try {
        const status = await git(
            root,
            "status",
            "--porcelain",
            "--",
            "README.md"
        );
        return status.trim() !== "";
    } catch {
        return false;
    }
};

/**
 * A spec is inherited when its current content equals some version of the same path in
 * the history of a core remote. Any difference keeps the file.
 */
export const listInheritedSpecs = async (root, remoteNames) => {
    const files = (await listDir(path.join(root, SPECS_DIR)))
        .filter((name) => name.endsWith(".md"))
        .map((name) => `${SPECS_DIR}/${name}`)
        .sort();
    if (files.length === 0) {
        return { inherited: [], own: [] };
    }
    const fetched = [];
    for (const name of remoteNames) {
        const refs = await git(root, "for-each-ref", `refs/remotes/${name}`);
        if (refs.trim() !== "") {
            fetched.push(name);
        }
    }
    if (fetched.length === 0) {
        const [name] = remoteNames;
        return {
            blocked: name
                ? `nenhuma removida: rode git fetch ${name} e repita com --clear-core-specs`
                : "nenhuma removida: adicione o remoto do core, rode git fetch e repita com --clear-core-specs",
        };
    }
    const log = await git(
        root,
        "log",
        ...fetched.map((name) => `--remotes=${name}`),
        "-m",
        "--raw",
        "--no-abbrev",
        "--no-renames",
        "--format=",
        "--",
        SPECS_DIR
    );
    const coreVersions = new Set(
        log.split("\n").flatMap((line) => {
            const match = RAW_DIFF_LINE.exec(line);
            return match ? [`${match[1]} ${match[2]}`] : [];
        })
    );
    const hashes = (await git(root, "hash-object", "--", ...files)).split("\n");
    const inherited = files.filter((file, index) =>
        coreVersions.has(`${hashes[index]} ${file}`)
    );
    return {
        inherited,
        own: files.filter((file) => !inherited.includes(file)),
    };
};

export const loadKickoff = async (root) => {
    const relative = `${PRODUCT_DIR}/kickoff.json`;
    const source = await readIfExists(path.join(root, relative));
    if (source === null) {
        throw new SetupError(`Falta ${relative}. Rode pnpm kickoff e salve.`);
    }
    let kickoff;
    try {
        kickoff = normalizeKickoff(JSON.parse(source));
    } catch (error) {
        throw new SetupError(
            `${relative} não pôde ser lido: ${error.message}. Nada foi gravado.`
        );
    }
    const schema = JSON.parse(await readFile(schemaFile, "utf8"));
    const issues = validateAgainstSchema(schema, kickoff);
    if (issues.length > 0) {
        throw new SetupError(
            [
                "kickoff.json fora do formato (scripts/kickoff/kickoff.schema.json). Nada foi gravado:",
                ...issues.map((issue) => `  ${issue.path}: ${issue.message}`),
            ].join("\n")
        );
    }
    if (!kickoff.product.name.trim()) {
        throw new SetupError(
            `product.name está vazio em ${relative}. Preencha o nome do produto. Nada foi gravado.`
        );
    }
    return kickoff;
};

const readFirebaserc = async (root) => {
    const source = await readIfExists(path.join(root, ".firebaserc"));
    try {
        firebaseDefaultProject(source);
    } catch {
        throw new SetupError(
            ".firebaserc não é um JSON válido. Nada foi gravado."
        );
    }
    return source;
};

const readApp = async (root, app) => {
    const dir = path.join(root, "apps", app);
    const names = await listDir(dir);
    return {
        example: await readIfExists(path.join(dir, ".env.example")),
        existingFile: ENV_FILES.find((file) => names.includes(file)) ?? null,
    };
};

export const readSnapshot = async (root, { remotes, clearCoreSpecs }) => {
    const kickoff = await loadKickoff(root);
    const apps = {};
    for (const app of APPS) {
        apps[app] = await readApp(root, app);
    }
    return {
        kickoff,
        apps,
        remotes,
        packageJson: await readFile(path.join(root, "package.json"), "utf8"),
        firebaserc: await readFirebaserc(root),
        readme: await readIfExists(path.join(root, "README.md")),
        readmeDirty: await isReadmeDirty(root),
        readmeTemplate: await readIfExists(
            path.join(root, "docs/templates/README.template.md")
        ),
        specs: clearCoreSpecs
            ? await listInheritedSpecs(root, coreRemoteNames(remotes))
            : null,
    };
};

export const applyPlan = async (root, changes) => {
    for (const change of changes) {
        const file = path.join(root, change.path);
        try {
            if (change.action === "delete") {
                await rm(file);
            } else {
                // "wx" fails instead of overwriting a file that appeared after the list.
                await writeFile(file, change.content, {
                    flag: change.action === "create" ? "wx" : "w",
                });
            }
        } catch (error) {
            throw new SetupError(
                `Falha em ${change.path} (${error.code ?? error.message}). Rode de novo para aplicar o que faltou.`
            );
        }
    }
};

const ACTION_LABEL = { create: "criar", update: "alterar", delete: "remover" };

const printSection = (title, lines) => {
    if (lines.length > 0) {
        console.info(`\n${title}`);
        for (const line of lines) {
            console.info(`  ${line}`);
        }
    }
};

const printPlan = (name, { changes, kept, pending }) => {
    console.info(`Preparar o fork: ${name}`);
    printSection(
        "Mudanças",
        changes.map(
            (change) =>
                `${ACTION_LABEL[change.action].padEnd(ACTION_WIDTH)} ${change.path.padEnd(PATH_WIDTH)} ${change.summary}`
        )
    );
    printSection("Mantidos", kept);
    printSection("Falta fazer", pending);
};

const confirm = async () => {
    const terminal = createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const closed = new AbortController();
    terminal.once("close", () => closed.abort());
    try {
        const answer = await terminal.question("\nAplicar? [s/N] ", {
            signal: closed.signal,
        });
        return YES.includes(answer.trim().toLowerCase());
    } catch (error) {
        // Ctrl+C or Ctrl+D count as "no".
        if (error.name === "AbortError") {
            return false;
        }
        throw error;
    } finally {
        terminal.close();
    }
};

const readOptions = (argv) => {
    try {
        return parseArgs({
            // pnpm forwards a literal "--" to the script.
            args: argv[0] === "--" ? argv.slice(1) : argv,
            options: {
                "firebase-project": { type: "string" },
                "clear-core-specs": { type: "boolean", default: false },
                yes: { type: "boolean", default: false },
            },
        }).values;
    } catch (error) {
        throw new SetupError(`${error.message}\n${USAGE}`);
    }
};

const setup = async (argv) => {
    const options = readOptions(argv);
    const remotes = await readRemotes(repoRoot);
    if (isCoreCheckout(remotes)) {
        throw new SetupError(
            `Este repositório é o core: o origin aponta para ${CORE_REPOSITORY}. Nada foi alterado.
Se é um clone novo para um produto, aponte o origin para o repositório dele e rode de novo:
  git remote rename origin upstream
  git remote add origin <url-do-repositorio-do-produto>`
        );
    }
    const firebaseProject = options["firebase-project"];
    if (firebaseProject !== undefined) {
        const issue = firebaseProjectIssue(firebaseProject);
        if (issue) {
            throw new SetupError(`--firebase-project: ${issue}.`);
        }
    }
    const snapshot = await readSnapshot(repoRoot, {
        remotes,
        clearCoreSpecs: options["clear-core-specs"],
    });
    const plan = buildPlan(snapshot, { firebaseProject });
    printPlan(snapshot.kickoff.product.name.trim(), plan);

    if (plan.changes.length === 0) {
        console.info("\nNada a mudar.");
        return;
    }
    if (!options.yes) {
        if (!(process.stdin.isTTY && process.stdout.isTTY)) {
            const command = ["pnpm fork:setup", ...argv, "--yes"].join(" ");
            console.info(
                `\nSem terminal interativo, nada foi gravado. Para gravar: ${command}`
            );
            process.exitCode = 1;
            return;
        }
        if (!(await confirm())) {
            console.info("Nada foi gravado.");
            return;
        }
    }
    await applyPlan(repoRoot, plan.changes);
    console.info(`\nPronto. Mudanças aplicadas: ${plan.changes.length}.`);
};

// Node resolves symlinks in import.meta.filename but not in argv[1].
if (realpathSync(process.argv[1]) === import.meta.filename) {
    try {
        await setup(process.argv.slice(2));
    } catch (error) {
        if (!(error instanceof SetupError)) {
            throw error;
        }
        console.error(error.message);
        process.exitCode = 1;
    }
}

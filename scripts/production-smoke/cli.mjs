import { realpathSync } from "node:fs";
import { parseArgs } from "node:util";
import { LOCAL_HOSTS, runChecks } from "./checks.mjs";
import { createClient } from "./http.mjs";
import { renderReport } from "./report.mjs";

const USAGE = `Uso:
  pnpm --silent run production:smoke --web <url> --app <url> --api <url>
                                     [--firebase-project <id> --firebase-key <chave>]

  --web               landing, ex.: https://example.com
  --app               painel. No arranjo single, o mesmo endereço da landing
  --api               API
  --firebase-project  id do projeto Firebase
  --firebase-key      chave pública do navegador (NEXT_PUBLIC_FIREBASE_API_KEY)
  --help              esta ajuda

Use --silent: sem ele o pnpm repete a linha de comando, com a chave.`;

const OPTIONS = {
    web: { type: "string" },
    app: { type: "string" },
    api: { type: "string" },
    "firebase-project": { type: "string" },
    "firebase-key": { type: "string" },
    help: { type: "boolean" },
};

const FIREBASE_FORMATS = {
    "firebase-project": /^[a-z0-9][a-z0-9.:-]*$/,
    "firebase-key": /^[\w-]+$/,
};

/** Its message is printed, so it names the option and never quotes what was typed. */
class UsageError extends Error {}

const toOrigin = (name, value) => {
    if (!value) {
        throw new UsageError(`Falta --${name}.`);
    }
    const url = URL.canParse(value) ? new URL(value) : null;
    const isAllowed =
        url &&
        (url.protocol === "https:" ||
            (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) &&
        !(url.username || url.password || url.search || url.hash) &&
        url.pathname === "/";
    if (!isAllowed) {
        throw new UsageError(
            `--${name} precisa ser um endereço https, sem caminho nem parâmetros (http só em localhost).`
        );
    }
    return url.origin;
};

const toFirebase = (values) => {
    for (const [name, format] of Object.entries(FIREBASE_FORMATS)) {
        if (values[name] && !format.test(values[name])) {
            throw new UsageError(`--${name} tem caracteres inválidos.`);
        }
    }
    const project = values["firebase-project"];
    const key = values["firebase-key"];
    return project && key ? { project, key } : null;
};

const readArguments = (argv) => {
    const args = argv[0] === "--" ? argv.slice(1) : argv;
    try {
        return parseArgs({ args, options: OPTIONS }).values;
    } catch {
        // Node's message quotes the offending argument, which may be the key.
        throw new UsageError("Argumento não reconhecido ou sem valor.");
    }
};

const exitCode = (rows, unreachable) => {
    if (rows.some((row) => row.status === "fail" && row.severity === "🔴")) {
        return 1;
    }
    return unreachable.length ? 2 : 0;
};

export async function main(
    argv,
    { print = console.log, printError = console.error } = {}
) {
    let targets;
    try {
        const values = readArguments(argv);
        if (values.help) {
            print(USAGE);
            return 0;
        }
        targets = {
            web: toOrigin("web", values.web),
            app: toOrigin("app", values.app),
            api: toOrigin("api", values.api),
            firebase: toFirebase(values),
        };
    } catch (error) {
        if (!(error instanceof UsageError)) {
            throw error;
        }
        printError(`${error.message}\n\n${USAGE}`);
        return 2;
    }

    const { redirect, rows, unreachable } = await runChecks(
        targets,
        createClient()
    );
    if (redirect) {
        printError(
            `${redirect.flag} redireciona para ${redirect.to}. Rode de novo com esse endereço.`
        );
        return 2;
    }

    print(renderReport(targets, rows));
    return exitCode(rows, unreachable);
}

// Node resolves symlinks in `import.meta.filename` but not in `argv`, and a mismatch here
// would end with code 0 without checking anything.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
    process.exitCode = await main(process.argv.slice(2));
}

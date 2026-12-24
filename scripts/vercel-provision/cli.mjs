import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";
import { buildPlan } from "./plan.mjs";
import { APPS, isSecret } from "./variables.mjs";
import { createClient, ProvisionError, provision } from "./vercel.mjs";

const ENV_FILE = ".env.vercel";
const MODEL = "scripts/vercel-provision/.env.example";
const PRODUCT_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 96;
const REPOSITORY = /^[\w.-]+\/[\w.-]+$/;
const GITHUB_REMOTE =
    /^(?:https?:\/\/(?:[^/@]*@)?github\.com\/|(?:ssh:\/\/)?git@github\.com(?::22\/|[:/]))([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i;
const EXIT = { ok: 0, failed: 1, usage: 2 };
const USAGE =
    "Uso: pnpm vercel:provision --name=<produto> [--apply] [--only=api|app|web] [--team=<slug>] [--repo=<dono/repo>]";

export const parseGithubRemote = (url) => {
    const match = GITHUB_REMOTE.exec(url.trim());
    return match ? `${match[1]}/${match[2]}` : null;
};

const originRepo = (root) => {
    try {
        return parseGithubRemote(
            execFileSync("git", ["-C", root, "remote", "get-url", "origin"], {
                encoding: "utf8",
                stdio: ["ignore", "pipe", "ignore"],
            })
        );
    } catch {
        return null;
    }
};

// The arguments are never echoed: one of them may be a token typed by mistake.
const readOptions = (argv) => {
    try {
        return parseArgs({
            args: argv[0] === "--" ? argv.slice(1) : argv,
            options: {
                name: { type: "string" },
                apply: { type: "boolean", default: false },
                only: { type: "string" },
                team: { type: "string" },
                repo: { type: "string" },
            },
        }).values;
    } catch {
        return null;
    }
};

const usageProblem = (options) => {
    if (!options) {
        return "Opção desconhecida ou incompleta.";
    }
    const { name, only, team, repo } = options;
    if (!(name && PRODUCT_NAME.test(name) && name.length <= MAX_NAME_LENGTH)) {
        return "Informe --name com letras minúsculas, números e hífens (ex.: --name=loja).";
    }
    if (only !== undefined && !APPS.includes(only)) {
        return "--only aceita api, app ou web.";
    }
    if (team !== undefined && !team.trim()) {
        return "--team está vazia; sem o slug, o envio iria para a conta padrão do token.";
    }
    if (repo !== undefined && !REPOSITORY.test(repo)) {
        return "--repo precisa ter o formato dono/repositorio.";
    }
    return null;
};

const printPlan = (write, { projects, ignored }) => {
    for (const project of projects) {
        write(
            `\n${project.name}  (${project.rootDirectory})  cria se não existir, reaproveita se existir`
        );
        for (const { key } of project.variables) {
            write(`  ${isSecret(key) ? "segredo" : "legível"}   ${key}`);
        }
        if (project.empty.length > 0) {
            write(`  vazias, não enviadas: ${project.empty.join(", ")}`);
        }
    }
    if (ignored.length > 0) {
        write("\nNão enviadas:");
        for (const { name, reason } of ignored) {
            write(`  ${name} (${reason})`);
        }
    }
};

const printResult = (write, { settings, failures, appUrl }) => {
    if (appUrl) {
        write(`\nURL de produção da app, para APP_ZONE_URL: ${appUrl}`);
    } else if (appUrl === null) {
        write(
            "\nA Vercel ainda não mostra a URL .vercel.app da app. Faça o primeiro deploy dela e rode --apply --only=app de novo, ou copie de Settings > Domains."
        );
    }
    for (const line of settings) {
        write(line);
    }
    if (failures.length > 0) {
        write("\nNão enviadas:");
        for (const { project, key, code } of failures) {
            write(`  ${project}  ${key}  (${code})`);
        }
    }
    write(
        `\nValor novo só vale num deploy novo; confira os deploys no painel. Apague ${ENV_FILE} ou guarde num cofre.`
    );
};

export const run = async ({ argv, env, root, fetch, wait, write }) => {
    const usage = (message) => {
        write(`${message}\n${USAGE}`);
        return EXIT.usage;
    };

    const options = readOptions(argv);
    const problem = usageProblem(options);
    if (problem) {
        return usage(problem);
    }

    let text;
    try {
        text = await readFile(path.join(root, ENV_FILE), "utf8");
    } catch {
        return usage(
            `Não encontrei ${ENV_FILE} na raiz. Copie ${MODEL} e preencha.`
        );
    }
    const repo = options.repo ?? originRepo(root);
    if (!repo) {
        return usage(
            "O origin do Git não é um repositório do GitHub. Informe --repo."
        );
    }

    const plan = buildPlan({ text, name: options.name, only: options.only });
    if (plan.issues.length > 0) {
        write("Arquivo recusado, nada foi enviado:");
        for (const issue of plan.issues) {
            write(`  ${issue.name}: ${issue.text}`);
        }
        return EXIT.failed;
    }

    if (!options.apply) {
        write(
            `Simulação: nada foi enviado. Repositório ${repo}, arranjo ${plan.layout}.`
        );
        printPlan(write, plan);
        write(
            "\nPara enviar: o mesmo comando com --apply e VERCEL_TOKEN no ambiente."
        );
        return EXIT.ok;
    }

    const token = env.VERCEL_TOKEN?.trim();
    if (!token) {
        return usage("Defina VERCEL_TOKEN no ambiente para usar --apply.");
    }
    const major = (await readFile(path.join(root, ".nvmrc"), "utf8"))
        .trim()
        .replace("v", "")
        .split(".")[0];

    try {
        const result = await provision({
            client: createClient({ token, team: options.team, fetch, wait }),
            projects: plan.projects,
            repo,
            nodeVersion: `${major}.x`,
            layout: plan.layout,
            report: write,
        });
        printResult(write, result);
        return result.failures.length + result.settings.length > 0
            ? EXIT.failed
            : EXIT.ok;
    } catch (error) {
        if (!(error instanceof ProvisionError)) {
            throw error;
        }
        write(error.message);
        return EXIT.failed;
    }
};

// argv keeps a symlinked path while import.meta resolves it; comparing them raw would
// make the command exit 0 without doing anything.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
    process.exitCode = await run({
        argv: process.argv.slice(2),
        env: process.env,
        root: path.join(import.meta.dirname, "..", ".."),
        fetch: globalThis.fetch,
        wait: setTimeout,
        write: (line) => console.info(line),
    });
}

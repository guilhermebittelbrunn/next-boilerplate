import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { planChangedTests, workersFor } from "./plan.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const DEFAULT_BASES = ["origin/main", "main"];
const MS_PER_SECOND = 1000;
const SHORT_SHA = 8;

const HELP = `Uso: pnpm test:changed [--base <ref>] [--consumers] [--dry-run]

Roda só os testes que alcançam o que a branch mudou desde a base, incluindo o que ainda não foi commitado.

  --base <ref>   Compara com outra base (padrão: origin/main).
  --consumers    Inclui os testes dos workspaces que consomem um pacote alterado.
  --dry-run      Mostra o plano sem rodar nada.
`;

const git = (...args) =>
    spawnSync("git", args, { cwd: repoRoot, encoding: "utf8" });

const fail = (message) => {
    process.stderr.write(`${message}\n`);
    process.exit(1);
};

const resolveBase = (requested) => {
    const candidates = requested ? [requested] : DEFAULT_BASES;
    for (const ref of candidates) {
        const { status, stdout } = git("merge-base", "HEAD", ref);
        if (status === 0) {
            return { ref, commit: stdout.trim() };
        }
    }
    return fail(
        `Não encontrei a base ${candidates.join(" nem ")}. Rode \`git fetch origin\` ou passe --base <ref>.`
    );
};

const listFiles = (...args) => {
    const { status, stdout, stderr } = git(...args);
    if (status !== 0) {
        fail(stderr.trim());
    }
    return stdout.split("\0").filter(Boolean);
};

const changedFiles = (commit) => [
    ...new Set([
        ...listFiles("diff", "--name-only", "-z", "--diff-filter=d", commit),
        ...listFiles("ls-files", "--others", "--exclude-standard", "-z"),
    ]),
];

const readWorkspaces = () => {
    const dirs = [
        ...["packages", "apps"].flatMap((group) =>
            readdirSync(path.join(repoRoot, group)).map(
                (name) => `${group}/${name}`
            )
        ),
        "turbo/generators",
    ];
    return dirs
        .filter((dir) =>
            existsSync(path.join(repoRoot, dir, "vitest.config.mts"))
        )
        .map((dir) => {
            const manifest = JSON.parse(
                readFileSync(path.join(repoRoot, dir, "package.json"), "utf8")
            );
            return {
                name: manifest.name,
                dir,
                dependencies: Object.keys({
                    ...manifest.dependencies,
                    ...manifest.devDependencies,
                }),
                emulator: Boolean(manifest.scripts?.["test:emulator"]),
            };
        });
};

const vitestArgs = (suite) =>
    suite.mode === "all"
        ? ["exec", "vitest", "run"]
        : [
              "exec",
              "vitest",
              "related",
              "--run",
              "--passWithNoTests",
              ...suite.files,
          ];

const buildSteps = ({ suites, scriptPackages, rootScripts, emulator }, api) => {
    const steps = suites.map((suite) => ({
        label: `${suite.name} (${suite.mode === "all" ? "suíte inteira" : `${suite.files.length} arquivos alterados`})`,
        cwd: suite.dir,
        args: vitestArgs(suite),
    }));
    if (scriptPackages) {
        steps.push({
            label: "pacotes de scripts/",
            cwd: ".",
            args: ["turbo", "run", "test", "--filter=./scripts/*"],
        });
    }
    if (rootScripts) {
        steps.push({
            label: "scripts da raiz",
            cwd: ".",
            args: ["run", "test:scripts"],
        });
    }
    if (emulator) {
        steps.push({
            label: `emulador (${emulator.mode === "all" ? "suíte inteira" : "relacionados"})`,
            cwd: api.dir,
            args: ["run", "test:emulator", ...emulator.files],
        });
    }
    return steps;
};

const runStep = ({ cwd, args }) =>
    new Promise((resolve) => {
        const child = spawn("pnpm", args, {
            cwd: path.join(repoRoot, cwd),
            stdio: "inherit",
            env: {
                ...process.env,
                NODE_ENV: "test",
                VITEST_MAX_WORKERS:
                    process.env.VITEST_MAX_WORKERS ??
                    String(workersFor(availableParallelism())),
            },
        });
        child.once("error", () => resolve(false));
        child.once("exit", (code) => resolve(code === 0));
    });

const { values } = parseArgs({
    options: {
        base: { type: "string" },
        consumers: { type: "boolean" },
        "dry-run": { type: "boolean" },
        help: { type: "boolean", short: "h" },
    },
});

if (values.help) {
    process.stdout.write(HELP);
    process.exit(0);
}

const base = resolveBase(values.base);
const files = changedFiles(base.commit);
const workspaces = readWorkspaces();
const plan = planChangedTests({
    files,
    workspaces,
    consumers: values.consumers,
});
const steps = buildSteps(
    plan,
    workspaces.find(({ emulator }) => emulator)
);

process.stdout.write(
    `${files.length} arquivos alterados desde ${base.ref} (${base.commit.slice(0, SHORT_SHA)}).\n`
);
for (const { label } of steps) {
    process.stdout.write(`  - ${label}\n`);
}
if (steps.length === 0) {
    process.stdout.write("Nenhum teste alcança essas mudanças.\n");
}

if (!values["dry-run"]) {
    const results = [];
    for (const step of steps) {
        process.stdout.write(`\n> ${step.label}\n`);
        const startedAt = Date.now();
        const passed = await runStep(step);
        const seconds = Math.round((Date.now() - startedAt) / MS_PER_SECOND);
        results.push({ label: step.label, passed, seconds });
    }
    process.stdout.write("\nResumo\n");
    for (const { label, passed, seconds } of results) {
        process.stdout.write(
            `  ${passed ? "passou" : "FALHOU"}  ${label}  ${seconds}s\n`
        );
    }
    if (results.some(({ passed }) => !passed)) {
        process.exitCode = 1;
    }
}

if (plan.leftToCi.length > 0) {
    process.stdout.write(
        `\nFicou para o CI: consumidores do que mudou em pacotes (${plan.leftToCi.join(", ")}). Para rodar aqui: --consumers.\n`
    );
}

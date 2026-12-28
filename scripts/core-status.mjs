import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const REMOTE = "upstream";
const MIN_GIT = "2.38.0";
const UPDATE_AVAILABLE = 2;
const SHORT_SHA = 7;
const MAX_OUTPUT = 67_108_864;
// --name-status -z writes each rename as status, old name, new name.
const RENAME_FIELDS = 3;
const TAG_REF = /^refs\/core\/v(\d+\.\d+\.\d+)$/;
const VERSION_HEADING = /^## \[(\d+\.\d+\.\d+)\]/;
const ANY_VERSION = /\d+\.\d+\.\d+/;
const LINE_BREAK = /\r?\n/;
const STARTS_WITH_SPACE = /^\s/;
const FORK_STEPS_HEADING = "### O que o fork precisa fazer";

const fail = (...lines) => {
    process.stderr.write(`${lines.join("\n")}\n`);
    process.exit(1);
};

const tryGit = (...args) => {
    const result = spawnSync("git", args, {
        encoding: "utf8",
        maxBuffer: MAX_OUTPUT,
    });
    return {
        status: result.status,
        stdout: result.stdout ?? "",
        stderr: result.error?.message ?? result.stderr,
    };
};

const git = (...args) => {
    const { status, stdout, stderr } = tryGit(...args);
    if (status !== 0) {
        fail(`O comando \`git ${args[0]}\` falhou:`, "", stderr.trim());
    }
    return stdout.trim();
};

const compareVersions = (a, b) => {
    const [left, right] = [a, b].map((version) =>
        version.split(".").map(Number)
    );
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
};

const nulList = (output) => output.split("\0").filter(Boolean);

const fileAt = (commit, file) => {
    const { status, stdout } = tryGit("show", `${commit}:${file}`);
    return status === 0 ? stdout : "";
};

const versionAt = (commit) => {
    const manifest = fileAt(commit, "package.json");
    return manifest ? JSON.parse(manifest).version : undefined;
};

const changedPaths = (from, to) =>
    nulList(git("diff", "--name-only", "--no-renames", "-z", from, to));

const renamedPaths = (from, to) => {
    const fields = nulList(
        git("diff", "--name-status", "--diff-filter=R", "-M", "-z", from, to)
    );
    const renames = [];
    for (let index = 0; index < fields.length; index += RENAME_FIELDS) {
        renames.push([fields[index + 1], fields[index + 2]]);
    }
    return renames;
};

const toBlocks = (lines) => {
    const blocks = [];
    let startsBlock = true;
    for (const line of lines) {
        if (line.trim() === "" || line.startsWith("#")) {
            startsBlock = true;
            continue;
        }
        const isParagraph = startsBlock && !STARTS_WITH_SPACE.test(line);
        if (line.startsWith("- ") || isParagraph || blocks.length === 0) {
            blocks.push(line);
        } else {
            blocks.push(`${blocks.pop()}\n${line}`);
        }
        startsBlock = false;
    }
    return blocks;
};

const splitSections = (text) => {
    const sections = new Map();
    let section;
    let bucket;
    for (const line of text.split(LINE_BREAK)) {
        if (line.startsWith("## ")) {
            const version = VERSION_HEADING.exec(line)?.[1];
            section = version ? { deliveries: [], steps: [] } : undefined;
            bucket = section?.deliveries;
            if (version) {
                sections.set(version, section);
            }
        } else if (section && line.startsWith("### ")) {
            bucket =
                line.trim() === FORK_STEPS_HEADING
                    ? section.steps
                    : section.deliveries;
        }
        bucket?.push(line);
    }
    return sections;
};

const parseChangelog = (text) =>
    new Map(
        [...splitSections(text)].map(([version, { deliveries, steps }]) => [
            version,
            {
                deliveries: toBlocks(deliveries).filter((block) =>
                    block.startsWith("- ")
                ),
                steps: toBlocks(steps),
            },
        ])
    );

const describeBlocks = (blocks, owned, { whenEmpty, whenOwned }) => {
    if (blocks.length === 0) {
        return whenEmpty;
    }
    const fresh = blocks.filter((block) => !owned.has(block));
    const known = blocks.length - fresh.length;
    return [fresh.join("\n"), known ? `${whenOwned}: ${known}.` : ""]
        .filter(Boolean)
        .join("\n\n");
};

const bulletList = (files) =>
    files.map((file) => `- ${file}`).join("\n") || "Nenhum.";

// The product may have put its own number in the version field, and it can match
// a core one. It only counts when that version's changelog came along.
const cameFromCore = (version, sections, ownSections) => {
    const own = ownSections.get(version)?.deliveries ?? [];
    return own.some((block) =>
        sections.get(version)?.deliveries.includes(block)
    );
};

const findWarnings = ({ start, headVersion, baseVersion, base }) => {
    const shortBase = base.slice(0, SHORT_SHA);
    if (!start) {
        return [
            `Este fork nasceu antes da 1.0.0: o \`version\` dele diz ${headVersion}, e nem o histórico nem o \`CHANGELOG.md\` mostram uma versão do core. A comparação parte do ponto em comum, ${shortBase}, e a lista da 1.0.0 pode citar o que o fork já tem. Antes do merge, leia "Fork anterior à 1.0.0" em docs/FORKING.md.`,
        ];
    }
    const warnings = [];
    if (headVersion !== start) {
        warnings.push(
            `O \`version\` do package.json diz ${headVersion}, mas o histórico e o \`CHANGELOG.md\` deste fork mostram o core ${start}. Volte o campo para ${start}: é por ele que o fork sabe de onde partiu.`
        );
    }
    if (baseVersion !== start) {
        warnings.push(
            `Atenção: o histórico do git só registra o core até ${shortBase} (versão ${baseVersion}). Uma atualização entrou por squash, rebase ou cópia, e o próximo merge vai conflitar de novo no que já foi resolvido. Como corrigir: "Se a atualização entrou por squash" em docs/FORKING.md.`
        );
    }
    return warnings;
};

const predictConflicts = (target) => {
    const merge = tryGit(
        "merge-tree",
        "--write-tree",
        "--name-only",
        "--no-messages",
        "-z",
        "HEAD",
        target
    );
    // A missing commit also exits with 1: only the tree id proves a merge ran.
    const [tree, ...conflicts] = nulList(merge.stdout);
    if (!(tree && (merge.status === 0 || merge.status === 1))) {
        fail("O git não conseguiu simular o merge:", "", merge.stderr.trim());
    }
    return { hasConflicts: merge.status === 1, conflicts };
};

const bothSidesWithoutConflict = (base, target, conflicts) => {
    const theirs = new Set(changedPaths(base, target));
    const different = new Set(changedPaths("HEAD", target));
    const conflicting = new Set(conflicts);
    // A conflict is reported under one name of a renamed file; the other one
    // must not show up as merging cleanly.
    for (const side of [target, "HEAD"]) {
        for (const [from, to] of renamedPaths(base, side)) {
            if (conflicting.has(to)) {
                conflicting.add(from);
            }
        }
    }
    return changedPaths(base, "HEAD").filter(
        (file) =>
            theirs.has(file) && different.has(file) && !conflicting.has(file)
    );
};

const upToDate = (latest, warnings = []) =>
    process.stdout.write(
        `${[
            `Sem versão nova: este fork já contém a ${latest}, a última versão do core.`,
            ...warnings,
        ].join("\n\n")}\n`
    );

const mergeBase = (target) => {
    const base = tryGit("merge-base", "HEAD", target).stdout.trim();
    if (base) {
        return base;
    }
    if (git("rev-parse", "--is-shallow-repository") === "true") {
        fail(
            "Este clone é raso e não alcança o ponto em comum com o core.",
            "",
            "  git fetch --unshallow origin",
            "",
            "No GitHub Actions, use `fetch-depth: 0` no actions/checkout."
        );
    }
    fail(
        "Este repositório não tem histórico em comum com o core, então o git não calcula o merge.",
        "Isso acontece quando o fork nasceu de uma cópia dos arquivos, sem o histórico.",
        "",
        `As versões do core já foram baixadas; compare à mão: git diff core/v<partida> ${target}`
    );
};

/** Prints the report and returns whether there is a newer core version. */
const report = (published) => {
    const latest = published.at(-1);
    const target = `core/v${latest}`;
    if (tryGit("merge-base", "--is-ancestor", target, "HEAD").status === 0) {
        upToDate(latest);
        return false;
    }

    const base = mergeBase(target);
    const sections = parseChangelog(fileAt(target, "CHANGELOG.md"));
    const ownChangelog = fileAt("HEAD", "CHANGELOG.md");
    const known = [...new Set([...published, ...sections.keys()])].sort(
        compareVersions
    );
    const headVersion = versionAt("HEAD");
    const baseVersion = versionAt(base);
    const start = known.findLast(
        (version) =>
            version === baseVersion ||
            (version === headVersion &&
                cameFromCore(version, sections, parseChangelog(ownChangelog)))
    );
    const warnings = findWarnings({ start, headVersion, baseVersion, base });
    if (start === latest) {
        upToDate(latest, warnings);
        return false;
    }

    const versions = known.filter(
        (version) =>
            compareVersions(version, latest) <= 0 &&
            (!start || compareVersions(version, start) > 0)
    );
    const owned = new Set(toBlocks(ownChangelog.split(LINE_BREAK)));
    const perVersion = (field, labels) =>
        versions.map(
            (version) =>
                `### ${version}\n\n${describeBlocks(sections.get(version)?.[field] ?? [], owned, labels)}`
        );
    const { hasConflicts, conflicts } = predictConflicts(target);
    const both = bothSidesWithoutConflict(base, target, conflicts);

    const output = [
        "# Atualização do core",
        [
            `- Versão deste fork: ${start ?? `anterior à 1.0.0 (${baseVersion})`}`,
            `- Última versão do core: ${latest}`,
            `- Versões novas: ${versions.length} (${versions.join(", ")})`,
        ].join("\n"),
        ...warnings,
        "## O que chegou",
        ...perVersion("deliveries", {
            whenEmpty: "Nenhuma entrega listada no changelog.",
            whenOwned: "Já no `CHANGELOG.md` deste fork",
        }),
        "## Passos manuais",
        ...perVersion("steps", {
            whenEmpty: "Não informado no changelog.",
            whenOwned:
                "Já no `CHANGELOG.md` deste fork, confira se foram feitos",
        }),
        `## Arquivos que vão conflitar (${conflicts.length})`,
        hasConflicts && conflicts.length === 0
            ? "O git prevê conflito, mas não aponta o arquivo."
            : bulletList(conflicts),
        `## Mudaram nos dois lados, sem conflito (${both.length})`,
        bulletList(both),
        "## Próximo passo",
        `Nada foi mudado no fork. A previsão vale para o último commit. Para atualizar, siga docs/FORKING.md, seção "Atualizar a partir do core", com \`git merge ${target}\`.`,
    ];
    process.stdout.write(`${output.join("\n\n")}\n`);
    return true;
};

const { values } = parseArgs({ options: { "exit-code": { type: "boolean" } } });

const installed = ANY_VERSION.exec(git("version"))?.[0] ?? "0.0.0";
if (compareVersions(installed, MIN_GIT) < 0) {
    fail(
        `Este comando precisa do git ${MIN_GIT} ou mais novo; o instalado é o ${installed}.`,
        "Versões anteriores não calculam o merge sem tocar nos arquivos. Atualize o git e rode de novo."
    );
}

if (tryGit("remote", "get-url", REMOTE).status !== 0) {
    fail(
        `Este repositório não tem o remoto \`${REMOTE}\`, que aponta para o core.`,
        "",
        `  git remote add ${REMOTE} <url-do-boilerplate>`,
        "",
        `Se o core já está em outro remoto, renomeie: git remote rename <nome> ${REMOTE}`,
        "No próprio core não há o que comparar: o relatório serve aos forks."
    );
}

// Core tags go to their own namespace so they never collide with the product's.
git(
    "fetch",
    "--quiet",
    "--prune",
    "--no-tags",
    "--no-prune-tags",
    "--no-write-fetch-head",
    REMOTE,
    "+refs/tags/v*:refs/core/v*"
);

const tags = git("for-each-ref", "--format=%(refname)", "refs/core")
    .split("\n")
    .flatMap((ref) => TAG_REF.exec(ref)?.[1] ?? [])
    .sort(compareVersions);

if (tags.length === 0) {
    fail(
        `O remoto \`${REMOTE}\` não tem nenhuma versão publicada (tag vX.Y.Z), então não há com o que comparar.`,
        "",
        `Confira se ele aponta para o core: git remote get-url ${REMOTE}`,
        'Se aponta, falta quem mantém o core publicar a tag: CHANGELOG.md, seção "Como cortar uma versão".'
    );
}

if (report(tags) && values["exit-code"]) {
    process.exitCode = UPDATE_AVAILABLE;
}

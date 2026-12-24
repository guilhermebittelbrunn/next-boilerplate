import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    chmodSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

const CONFLICTING_FILES = 5;
const EXECUTABLE = 0o755;
const script = path.join(import.meta.dirname, "..", "core-status.mjs");
const root = mkdtempSync(path.join(tmpdir(), "core-status-"));
const env = {
    ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))
    ),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
};

after(() => rmSync(root, { recursive: true, force: true }));

const git = (cwd, ...args) =>
    execFileSync("git", args, {
        cwd,
        env,
        encoding: "utf8",
        stdio: "pipe",
    }).trim();

const run = (cwd, args = [], extraEnv = {}) =>
    spawnSync(process.execPath, [script, ...args], {
        cwd,
        env: { ...env, ...extraEnv },
        encoding: "utf8",
    });

const write = (repo, files) => {
    for (const [name, content] of Object.entries(files)) {
        const file = path.join(repo, name);
        if (content === null) {
            rmSync(file);
            continue;
        }
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, content);
    }
};

const commit = (repo, files) => {
    write(repo, files);
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "--allow-empty", "-m", "change");
};

const tag = (repo, version) =>
    git(repo, "tag", "-a", `v${version}`, "-m", `v${version}`);

const manifest = (version, name = "core") =>
    `${JSON.stringify({ name, version }, null, 4)}\n`;

const changelog = (...sections) => `# Changelog\n\n${sections.join("\n\n")}\n`;

const lines = (...changed) =>
    `${Array.from({ length: 12 }, (_, index) => changed[index] ?? `line ${index}`).join("\n")}\n`;

const UNRELEASED = "## [Não lançado]\n\n- texto solto que não é entrega";
const V100 = "## [1.0.0]\n\n### Adicionado\n\n- Base";
const DELIVERY_110 = "- Entrega com duas linhas\n  que continua na segunda";
const STEP_110 = "- Defina a variável nova\n  antes do build.";
const V110 = `## [1.1.0]\n\n### Adicionado\n\n#### Grupo interno\n\n${DELIVERY_110}\n\n### O que o fork precisa fazer\n\n${STEP_110}`;
const V120 = "## [1.2.0]\n\n### Corrigido\n\n- Coisa da 1.2.0";

const newDir = (label) => mkdtempSync(path.join(root, `${label}-`));

const createCore = (files = {}) => {
    const core = newDir("core");
    git(core, "init", "--quiet", "-b", "main");
    commit(core, {
        "package.json": manifest("1.0.0"),
        "CHANGELOG.md": changelog(V100),
        ...files,
    });
    tag(core, "1.0.0");
    return core;
};

const release = (core, version, sections, files = {}) => {
    commit(core, {
        "package.json": manifest(version),
        "CHANGELOG.md": changelog(...sections),
        ...files,
    });
    tag(core, version);
};

const createFork = (core) => {
    const fork = newDir("fork");
    git(root, "clone", "--quiet", core, fork);
    git(fork, "remote", "rename", "origin", "upstream");
    return fork;
};

/** A core at 1.2.0 and a fork cloned at 1.0.0. */
const behind = () => {
    const core = createCore();
    const fork = createFork(core);
    release(core, "1.1.0", [UNRELEASED, V110, V100]);
    release(core, "1.2.0", [V120, V110, V100]);
    return { core, fork };
};

const realGit = execFileSync("sh", ["-c", "command -v git"], {
    encoding: "utf8",
}).trim();

/** A `git` on the PATH that answers `merge-tree` itself and delegates the rest. */
const fakeMergeTree = (answer) => {
    const bin = newDir("bin");
    const fake = path.join(bin, "git");
    writeFileSync(
        fake,
        `#!/bin/sh\nif [ "$1" = merge-tree ]; then ${answer}; fi\nexec "${realGit}" "$@"\n`
    );
    chmodSync(fake, EXECUTABLE);
    return { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
};

const section = (output, heading) =>
    output.split(`## ${heading}`)[1].split("\n## ")[0];

const listed = (output, heading) =>
    section(output, heading)
        .split("\n")
        .filter((line) => line.startsWith("- "))
        .map((line) => line.slice(2))
        .sort();

describe("core:status", () => {
    it("lists deliveries and manual steps of every new version", () => {
        const { fork } = behind();

        const { status, stdout, stderr } = run(fork);

        assert.equal(status, 0, stderr);
        assert.ok(stdout.includes("- Versão deste fork: 1.0.0"));
        assert.ok(stdout.includes("- Versões novas: 2 (1.1.0, 1.2.0)"));
        const arrived = section(stdout, "O que chegou");
        assert.ok(arrived.includes(DELIVERY_110));
        assert.ok(arrived.includes("- Coisa da 1.2.0"));
        assert.ok(!stdout.includes("Grupo interno"));
        assert.ok(!stdout.includes("texto solto"));
        const steps = section(stdout, "Passos manuais");
        assert.ok(steps.includes(`### 1.1.0\n\n${STEP_110}`));
        assert.ok(steps.includes("### 1.2.0\n\nNão informado no changelog."));
    });

    it("predicts the same conflicts as the real merge", () => {
        const renamed = lines();
        const core = createCore({
            "content.txt": lines(),
            "removedByCore.txt": lines(),
            "removedByFork.txt": lines(),
            "renamed.txt": renamed,
            "ação nova.txt": lines(),
            "clean.txt": lines(),
            "same.txt": lines(),
        });
        const fork = createFork(core);
        release(core, "1.1.0", [V110, V100], {
            "content.txt": lines("core"),
            "removedByCore.txt": null,
            "removedByFork.txt": lines("core"),
            "renamed.txt": null,
            "moved.txt": lines("core"),
            "ação nova.txt": lines("core"),
            "clean.txt": lines("core"),
            "same.txt": lines("both"),
        });
        commit(fork, {
            "content.txt": lines("fork"),
            "removedByCore.txt": lines("fork"),
            "removedByFork.txt": null,
            "renamed.txt": lines("fork"),
            "ação nova.txt": lines("fork"),
            "clean.txt": lines(
                ...Array.from({ length: 11 }, (_, index) => `line ${index}`),
                "fork"
            ),
            "same.txt": lines("both"),
        });

        const { stdout } = run(fork);
        assert.throws(() => git(fork, "merge", "core/v1.1.0"));
        const merged = git(fork, "diff", "--name-only", "--diff-filter=U", "-z")
            .split("\0")
            .filter(Boolean)
            .sort();

        assert.deepEqual(listed(stdout, "Arquivos que vão conflitar"), merged);
        assert.equal(merged.length, CONFLICTING_FILES);
        assert.deepEqual(listed(stdout, "Mudaram nos dois lados"), [
            "clean.txt",
        ]);
    });

    it("changes nothing in the fork", () => {
        const { fork } = behind();
        commit(fork, { "own.txt": "committed\n" });
        write(fork, { "own.txt": "dirty\n", "staged.txt": "staged\n" });
        git(fork, "add", "staged.txt");
        const snapshot = () => ({
            status: git(fork, "status", "--porcelain=v2"),
            refs: git(fork, "for-each-ref")
                .split("\n")
                .filter((ref) => !ref.includes("\trefs/core/")),
            head: git(fork, "rev-parse", "HEAD"),
            index: createHash("sha1")
                .update(readFileSync(path.join(fork, ".git", "index")))
                .digest("hex"),
        });
        const before = snapshot();

        assert.equal(run(fork).status, 0);

        assert.deepEqual(snapshot(), before);
    });

    it("ignores the fork's own tags", () => {
        const { fork } = behind();
        commit(fork, { "own.txt": "product\n" });
        tag(fork, "1.1.0");
        tag(fork, "9.0.0");
        const tags = () => git(fork, "show-ref", "--tags");
        const before = tags();

        const { stdout } = run(fork);

        assert.ok(stdout.includes("- Última versão do core: 1.2.0"));
        assert.equal(tags(), before);
    });

    it("orders versions numerically and skips pre-releases", () => {
        const core = createCore();
        const fork = createFork(core);
        release(core, "1.9.0", [V100]);
        release(core, "1.10.0", [V100]);
        commit(core, {});
        tag(core, "2.0.0-rc.1");

        const { stdout } = run(fork);

        assert.ok(stdout.includes("- Última versão do core: 1.10.0"));
        assert.ok(stdout.includes("- Versões novas: 2 (1.9.0, 1.10.0)"));
    });

    it("says there is nothing new to an up to date fork", () => {
        const core = createCore();
        const fork = createFork(core);

        const { status, stdout } = run(fork, ["--exit-code"]);

        assert.equal(status, 0);
        assert.ok(stdout.startsWith("Sem versão nova"));
        assert.ok(stdout.includes("1.0.0"));
    });

    it("counts what a fork cloned between versions already has", () => {
        const core = createCore();
        commit(core, {
            "CHANGELOG.md": changelog(
                `## [Não lançado]\n\n### Adicionado\n\n${DELIVERY_110}\n\n### O que o fork precisa fazer\n\n${STEP_110}`,
                V100
            ),
        });
        const fork = createFork(core);
        release(core, "1.1.0", [V110, V100]);

        const { stdout } = run(fork);

        assert.ok(!stdout.includes(DELIVERY_110));
        assert.ok(stdout.includes("Já no `CHANGELOG.md` deste fork: 1."));
        assert.ok(stdout.includes("confira se foram feitos: 1."));
    });

    it("warns about a squashed update until the merge is recorded", () => {
        const core = createCore({ "content.txt": lines() });
        const fork = createFork(core);
        commit(fork, { "own.txt": "product\n" });
        release(core, "1.1.0", [V110, V100], { "content.txt": lines("core") });
        run(fork);
        git(fork, "merge", "--squash", "core/v1.1.0");
        git(fork, "commit", "--quiet", "-m", "squash");
        release(core, "1.2.0", [V120, V110, V100]);

        const squashed = run(fork).stdout;

        assert.ok(squashed.includes("Atenção: o histórico do git"));
        assert.deepEqual(listed(squashed, "Mudaram nos dois lados"), []);

        const tree = git(fork, "rev-parse", "HEAD^{tree}");
        git(fork, "merge", "--quiet", "-s", "ours", "core/v1.1.0");

        assert.equal(git(fork, "rev-parse", "HEAD^{tree}"), tree);
        assert.ok(!run(fork).stdout.includes("Atenção"));
    });

    it("guides a fork born before 1.0.0", () => {
        const core = newDir("core");
        git(core, "init", "--quiet", "-b", "main");
        commit(core, { "package.json": manifest("5.2.3") });
        const fork = createFork(core);
        const shared = git(fork, "rev-parse", "--short=7", "HEAD");
        release(core, "1.0.0", [V100]);
        release(core, "1.1.0", [V110, V100]);

        const { status, stdout } = run(fork);

        assert.equal(status, 0);
        assert.ok(stdout.includes("anterior à 1.0.0 (5.2.3)"));
        assert.ok(stdout.includes(`ponto em comum, ${shared}`));
        assert.ok(stdout.includes("- Versões novas: 2 (1.0.0, 1.1.0)"));
    });

    it("starts from the merge base when the version field was edited", () => {
        const { fork } = behind();
        commit(fork, { "package.json": manifest("0.3.1") });

        const { stdout } = run(fork);

        assert.ok(stdout.includes("- Versão deste fork: 1.0.0"));
        assert.ok(stdout.includes("Volte o campo para 1.0.0"));
    });

    it("does not take the product's version number for a core release", () => {
        const ownChangelogs = [
            {},
            {
                "CHANGELOG.md": changelog(
                    "## [1.0.0]\n\n### Adicionado\n\n- Primeira versão do produto"
                ),
            },
        ];
        for (const ownChangelog of ownChangelogs) {
            const core = newDir("core");
            git(core, "init", "--quiet", "-b", "main");
            commit(core, { "package.json": manifest("5.2.3") });
            const fork = createFork(core);
            release(core, "1.0.0", [V100]);
            commit(fork, {
                "package.json": manifest("1.0.0", "product"),
                ...ownChangelog,
            });

            const { status, stdout } = run(fork, ["--exit-code"]);

            assert.equal(status, 2);
            assert.ok(stdout.includes("anterior à 1.0.0 (5.2.3)"));
            assert.ok(stdout.includes("- Versões novas: 1 (1.0.0)"));
            assert.ok(!stdout.includes("Atenção"));
        }
    });

    it("keeps a release as new when only the version field reached it", () => {
        const core = createCore();
        const fork = createFork(core);
        release(core, "1.1.0", [V110, V100]);
        commit(fork, { "package.json": manifest("1.1.0", "product") });

        const { status, stdout } = run(fork, ["--exit-code"]);

        assert.equal(status, 2);
        assert.ok(stdout.includes("- Versão deste fork: 1.0.0"));
        assert.ok(stdout.includes("- Versões novas: 1 (1.1.0)"));
        assert.ok(stdout.includes("Volte o campo para 1.0.0"));
    });

    it("starts from the merged release when the version field went back", () => {
        const { fork } = behind();
        run(fork);
        git(fork, "merge", "--quiet", "core/v1.1.0");
        commit(fork, { "package.json": manifest("1.0.0") });

        const { stdout } = run(fork);

        assert.ok(stdout.includes("- Versão deste fork: 1.1.0"));
        assert.ok(stdout.includes("Volte o campo para 1.1.0"));
        assert.ok(stdout.includes("- Versões novas: 1 (1.2.0)"));
    });

    it("keeps the fork's tags when git is set to prune them", () => {
        const { fork } = behind();
        git(fork, "config", "fetch.prune", "true");
        git(fork, "config", "fetch.pruneTags", "true");
        git(fork, "config", "remote.upstream.pruneTags", "true");
        tag(fork, "9.0.0");
        const tags = () => git(fork, "show-ref", "--tags");
        const before = tags();

        assert.equal(run(fork).status, 0);

        assert.equal(tags(), before);
    });

    it("reports a release without a changelog section as not informed", () => {
        const core = createCore();
        const fork = createFork(core);
        release(core, "1.1.0", [V100]);

        const { stdout } = run(fork);

        assert.ok(
            section(stdout, "O que chegou").includes(
                "### 1.1.0\n\nNenhuma entrega listada no changelog."
            )
        );
        assert.ok(
            section(stdout, "Passos manuais").includes(
                "### 1.1.0\n\nNão informado no changelog."
            )
        );
    });

    it("is up to date when cloned after a release that has no tag yet", () => {
        const core = createCore();
        commit(core, {
            "package.json": manifest("1.1.0"),
            "CHANGELOG.md": changelog(V110, V100),
        });
        const fork = createFork(core);

        const { status, stdout } = run(fork, ["--exit-code"]);

        assert.equal(status, 0);
        assert.ok(stdout.startsWith("Sem versão nova"));
    });

    it("says there is a conflict even when git names no file", () => {
        const { fork } = behind();

        const { status, stdout } = run(
            fork,
            [],
            fakeMergeTree("printf 'tree\\000'; exit 1")
        );

        assert.equal(status, 0);
        assert.ok(
            stdout.includes("O git prevê conflito, mas não aponta o arquivo.")
        );
    });

    it("exits with 2 only when asked and there is a new version", () => {
        const { fork } = behind();

        assert.equal(run(fork, ["--exit-code"]).status, 2);
        assert.equal(run(fork).status, 0);
        assert.equal(run(fork, ["--unknown"]).status, 1);
    });
});

describe("core:status errors", () => {
    /** `arrange` returns the directory to run in and any extra environment. */
    const itFails = (name, message, arrange) =>
        it(name, () => {
            const { cwd, extraEnv } = arrange();

            const { status, stdout, stderr } = run(cwd, [], extraEnv);

            assert.equal(status, 1);
            assert.equal(stdout, "");
            assert.ok(stderr.includes(message), stderr);
        });

    itFails("requires a recent git", "o instalado é o 2.34.1", () => {
        const bin = newDir("bin");
        const fake = path.join(bin, "git");
        writeFileSync(fake, "#!/bin/sh\necho 'git version 2.34.1'\n");
        chmodSync(fake, EXECUTABLE);
        return { cwd: bin, extraEnv: { PATH: bin } };
    });

    itFails(
        "requires the upstream remote",
        "não tem o remoto `upstream`",
        () => ({ cwd: createCore() })
    );

    itFails("requires a published tag", "nenhuma versão publicada", () => {
        const core = createCore();
        git(core, "tag", "-d", "v1.0.0");
        return { cwd: createFork(core) };
    });

    itFails(
        "never reports from a previous fetch",
        "O comando `git fetch` falhou",
        () => {
            const { fork } = behind();
            run(fork);
            const missing = path.join(root, "missing");
            git(fork, "remote", "set-url", "upstream", missing);
            return { cwd: fork };
        }
    );

    itFails(
        "stops when git cannot simulate the merge",
        "não conseguiu simular o merge",
        () => ({
            cwd: behind().fork,
            extraEnv: fakeMergeTree("echo broken >&2; exit 1"),
        })
    );

    itFails(
        "tells a shallow clone to fetch the history",
        "git fetch --unshallow",
        () => {
            const { core, fork } = behind();
            commit(fork, { "own.txt": "product\n" });
            const shallow = newDir("shallow");
            const origin = pathToFileURL(fork).href;
            git(root, "clone", "--quiet", "--depth", "1", origin, shallow);
            git(shallow, "remote", "add", "upstream", core);
            return { cwd: shallow };
        }
    );

    itFails(
        "explains a fork without common history",
        "não tem histórico em comum",
        () => {
            const orphan = newDir("orphan");
            git(orphan, "init", "--quiet", "-b", "main");
            commit(orphan, { "package.json": manifest("1.0.0", "copy") });
            git(orphan, "remote", "add", "upstream", createCore());
            return { cwd: orphan };
        }
    );
});

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
    appendFileSync,
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { createEmptyKickoff } from "../../kickoff/documents.mjs";
import { applyPlan } from "../cli.mjs";
import {
    CORE_FIREBASE_PROJECT,
    CORE_PACKAGE_NAME,
    CORE_REPOSITORY_URL,
} from "../core.mjs";
import { APPS } from "../plan.mjs";

const CORE_REMOTE_HINT = /git remote rename origin upstream/;
const SECRET = /s3cr3t/;
const RUN_KICKOFF = /pnpm kickoff/;
const UNREADABLE = /não pôde ser lido/;
const WRONG_VERSION = /version: esperado 4/;
const EMPTY_NAME = /product\.name/;
const WRONG_MODE = /product\.mode: valor fora da lista/;
const USAGE_TEXT = /Uso: pnpm fork:setup/;
const EMULATOR_ID = /emuladores/;
const RERUN_WITH_YES = /pnpm fork:setup --yes/;
const NEW_NAME = /"name": "agendai"/;
const SAME_VERSION = /"version": "1\.0\.0"/;
const NEW_PROJECT = /acme-teste-123/;
const PRODUCT_NAME = /Agendaí/;
const ADD_UPSTREAM = /git remote add upstream/;
const NOTHING_TO_DO = /Nada a mudar\./;
const ONE_CHANGE = /Mudanças aplicadas: 1\./;
const UNREADABLE_REMOTES = /remotos do Git não puderam ser lidos/;
const DIRTY_README = /mudança não commitada/;
const STILL_CORE = /\.firebaserc .*ainda aponta/;
const DONE = /Pronto/;
const ADD_CORE = /adicione o remoto do core/;
const FETCH_CORE = /git fetch upstream/;
const ENV_APP_NAME = /^NEXT_PUBLIC_APP_NAME="Agendaí"$/m;
const NOTHING_WRITTEN = /Nada foi gravado\./;
const BAD_FIREBASERC = /\.firebaserc não é um JSON válido/;
const EXISTING_ENV = /Falha em \.env \(EEXIST\)/;
const MISSING_SPEC = /Falha em gone\.md \(ENOENT\)/;

const repoRoot = path.join(import.meta.dirname, "..", "..", "..");
const PRODUCT_URL = "https://github.com/example/produto.git";

const env = {
    ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))
    ),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "test",
    GIT_COMMITTER_EMAIL: "test@example.com",
};

const sandboxes = [];
after(() => {
    for (const dir of sandboxes) {
        rmSync(dir, { recursive: true, force: true });
    }
});

const git = (root, ...args) =>
    execFileSync("git", ["-C", root, ...args], { env, encoding: "utf8" });

const write = (root, file, content) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
};
const read = (root, file) => readFileSync(path.join(root, file), "utf8");

const writeKickoff = (root, patch = {}) => {
    const empty = createEmptyKickoff();
    write(
        root,
        "docs/product/kickoff.json",
        JSON.stringify({
            ...empty,
            ...patch,
            product: { ...empty.product, name: "Agendaí", ...patch.product },
        })
    );
};

/** A clone of a core-like repository, with `origin` pointing where the caller says. */
const createRepo = ({ origin = PRODUCT_URL, kickoff = true } = {}) => {
    const root = mkdtempSync(path.join(tmpdir(), "fork-setup-"));
    sandboxes.push(root);
    for (const file of [
        "scripts/kickoff",
        "scripts/fork-setup",
        "docs/templates/README.template.md",
        ...APPS.map((app) => `apps/${app}/.env.example`),
    ]) {
        cpSync(path.join(repoRoot, file), path.join(root, file), {
            recursive: true,
        });
    }
    write(
        root,
        "package.json",
        `{\n  "name": "${CORE_PACKAGE_NAME}",\n  "version": "1.0.0",\n  "type": "module"\n}\n`
    );
    write(
        root,
        ".firebaserc",
        `{\n  "projects": {\n    "default": "${CORE_FIREBASE_PROJECT}"\n  }\n}\n`
    );
    write(root, "README.md", "# 🧱 next-boilerplate\n");
    write(root, ".gitignore", ".env\n.env.local\n");
    write(root, "specs/features/core-kept.md", "core kept\n");
    write(root, "specs/features/core-edited.md", "core edited\n");
    write(root, "specs/BACKLOG.md", "backlog\n");
    git(root, "init", "--quiet", "--initial-branch=main");
    git(root, "add", "-A");
    git(root, "commit", "--quiet", "-m", "core");
    if (origin) {
        git(root, "remote", "add", "origin", origin);
    }
    if (kickoff) {
        writeKickoff(root);
    }
    return root;
};

const addFetchedCore = (root, name = "upstream") => {
    git(root, "remote", "add", name, CORE_REPOSITORY_URL);
    git(root, "update-ref", `refs/remotes/${name}/main`, "HEAD");
};

const setup = (root, ...args) =>
    spawnSync(
        process.execPath,
        [path.join(root, "scripts/fork-setup/cli.mjs"), ...args],
        { env, encoding: "utf8" }
    );

const FAKE_TTY =
    "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true";

/** Feeds `input` to the question; an empty string is the same as Ctrl+D. */
const answer = (root, input) =>
    spawnSync(
        process.execPath,
        ["--import", FAKE_TTY, path.join(root, "scripts/fork-setup/cli.mjs")],
        { env, input, encoding: "utf8" }
    );

const snapshot = (root) =>
    [
        git(root, "status", "--porcelain", "--ignored", "-uall"),
        ...[
            "package.json",
            ".firebaserc",
            "README.md",
            ...APPS.map((app) => `apps/${app}/.env`),
        ].map((file) =>
            existsSync(path.join(root, file)) ? read(root, file) : null
        ),
    ].join("\n---\n");

/** Runs a command that must be refused and reports whether the tree stayed the same. */
const refuse = (root, args) => {
    const before = snapshot(root);
    const { status, stdout, stderr } = setup(root, ...args);
    return {
        status,
        output: stdout + stderr,
        unchanged: snapshot(root) === before,
    };
};

const REFUSED = { status: 1, unchanged: true };
const outcome = ({ status, unchanged }) => ({ status, unchanged });

describe("fork:setup refusals", () => {
    it("refuses the core, with or without kickoff, and hides the URL", () => {
        for (const kickoff of [true, false]) {
            const root = createRepo({
                origin: "https://s3cr3t@github.com/guilhermebittelbrunn/next-boilerplate.git",
                kickoff,
            });
            const result = refuse(root, ["--yes"]);
            assert.deepEqual(outcome(result), REFUSED);
            assert.match(result.output, CORE_REMOTE_HINT);
            assert.doesNotMatch(result.output, SECRET);
        }
    });

    it("refuses when git cannot list the remotes", () => {
        const root = createRepo();
        appendFileSync(path.join(root, ".git/config"), "[broken\n");
        const before = read(root, "package.json");
        const result = setup(root, "--yes");
        assert.equal(result.status, 1, result.stdout);
        assert.match(result.stderr, UNREADABLE_REMOTES);
        assert.equal(read(root, "package.json"), before);
        assert.equal(existsSync(path.join(root, "apps/api/.env")), false);
    });

    it("refuses a missing or invalid kickoff", () => {
        const root = createRepo({ kickoff: false });
        const cases = [
            [() => null, RUN_KICKOFF],
            [
                () => write(root, "docs/product/kickoff.json", "{ broken"),
                UNREADABLE,
            ],
            [() => writeKickoff(root, { version: 99 }), WRONG_VERSION],
            [() => writeKickoff(root, { product: { name: "  " } }), EMPTY_NAME],
            [
                () => writeKickoff(root, { product: { mode: "freemium" } }),
                WRONG_MODE,
            ],
        ];
        for (const [arrange, message] of cases) {
            arrange();
            const result = refuse(root, ["--yes"]);
            assert.deepEqual(outcome(result), REFUSED, result.output);
            assert.match(result.output, message);
        }
    });

    it("refuses unknown options and bad project ids", () => {
        const root = createRepo();
        const cases = [
            [["--force"], USAGE_TEXT],
            [["extra"], USAGE_TEXT],
            [["--firebase-project", "demo-x-project"], EMULATOR_ID],
        ];
        for (const [args, message] of cases) {
            const result = refuse(root, args);
            assert.deepEqual(outcome(result), REFUSED, result.output);
            assert.match(result.output, message);
        }
    });

    it("refuses a .firebaserc that is not JSON", () => {
        const root = createRepo();
        write(root, ".firebaserc", "{ broken");
        const result = refuse(root, ["--yes"]);
        assert.deepEqual(outcome(result), REFUSED, result.output);
        assert.match(result.output, BAD_FIREBASERC);
    });

    it("writes nothing without a terminal or --yes", () => {
        const result = refuse(createRepo(), []);
        assert.deepEqual(outcome(result), REFUSED, result.output);
        assert.match(result.output, RERUN_WITH_YES);
    });
});

describe("fork:setup", () => {
    it("applies the kickoff once and then reports nothing to change", () => {
        const root = createRepo();
        const first = setup(
            root,
            "--",
            "--yes",
            "--firebase-project",
            "acme-teste-123"
        );
        assert.equal(first.status, 0, first.stderr);
        assert.match(read(root, "package.json"), NEW_NAME);
        assert.match(read(root, "package.json"), SAME_VERSION);
        assert.match(read(root, ".firebaserc"), NEW_PROJECT);
        assert.match(read(root, "README.md"), PRODUCT_NAME);
        for (const app of APPS) {
            assert.match(read(root, `apps/${app}/.env`), ENV_APP_NAME);
        }
        assert.match(first.stdout, ADD_UPSTREAM);
        assert.equal(git(root, "remote").trim(), "origin");
        assert.equal(
            existsSync(path.join(root, "specs/features/core-kept.md")),
            true
        );

        const before = snapshot(root);
        const second = setup(root, "--firebase-project", "acme-teste-123");
        assert.equal(second.status, 0, second.stderr);
        assert.match(second.stdout, NOTHING_TO_DO);
        assert.equal(snapshot(root), before);

        rmSync(path.join(root, "apps/web/.env"));
        const third = setup(root, "--yes");
        assert.match(third.stdout, ONE_CHANGE);
        assert.equal(snapshot(root), before);
    });

    it("runs without origin and keeps existing env files and a dirty README", () => {
        const root = createRepo({ origin: null });
        write(root, "apps/app/.env.local", "MINE=1\n");
        write(root, "apps/api/.env", "MINE=2\n");
        write(root, "README.md", "# next-boilerplate\n\nedit\n");
        const result = setup(root, "--yes");
        assert.equal(result.status, 0, result.stderr);
        assert.equal(read(root, "apps/api/.env"), "MINE=2\n");
        assert.equal(existsSync(path.join(root, "apps/app/.env")), false);
        assert.equal(existsSync(path.join(root, "apps/web/.env")), true);
        assert.equal(read(root, "README.md"), "# next-boilerplate\n\nedit\n");
        assert.match(result.stdout, DIRTY_README);
        assert.match(result.stdout, STILL_CORE);
    });

    it("runs in a copy without a repository", () => {
        const root = createRepo({ origin: null });
        rmSync(path.join(root, ".git"), { recursive: true, force: true });
        const result = setup(root, "--yes");
        assert.equal(result.status, 0, result.stderr);
        assert.match(read(root, "package.json"), NEW_NAME);
    });

    it("runs when the script path goes through a symlink", () => {
        const root = createRepo();
        const link = `${root}-link`;
        sandboxes.push(link);
        symlinkSync(root, link);
        const result = setup(link, "--yes");
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, DONE);
    });
});

describe("fork:setup question", () => {
    it("writes nothing unless the answer is yes", () => {
        const root = createRepo();
        for (const input of ["n\n", "\n", "talvez\n", ""]) {
            const before = snapshot(root);
            const result = answer(root, input);
            assert.equal(result.status, 0, result.stderr);
            assert.match(result.stdout, NOTHING_WRITTEN, input);
            assert.equal(snapshot(root), before, input);
        }
    });

    it("writes when the answer is yes, in any case", () => {
        for (const input of ["s\n", " SIM \n", "y\n"]) {
            const root = createRepo();
            const result = answer(root, input);
            assert.equal(result.status, 0, result.stderr);
            assert.match(result.stdout, DONE, input);
            assert.match(read(root, "package.json"), NEW_NAME);
        }
    });
});

describe("fork:setup writing", () => {
    const sandbox = () => {
        const root = mkdtempSync(path.join(tmpdir(), "fork-setup-"));
        sandboxes.push(root);
        return root;
    };

    it("does not overwrite a file that appeared after the list", async () => {
        const root = sandbox();
        write(root, ".env", "MINE=1\n");
        await assert.rejects(
            applyPlan(root, [
                { path: ".env", action: "create", content: "OTHER=1\n" },
            ]),
            EXISTING_ENV
        );
        assert.equal(read(root, ".env"), "MINE=1\n");
    });

    it("stops at the failing file and names it", async () => {
        const root = sandbox();
        await assert.rejects(
            applyPlan(root, [
                { path: "first", action: "create", content: "1" },
                { path: "gone.md", action: "delete" },
                { path: "last", action: "create", content: "3" },
            ]),
            MISSING_SPEC
        );
        assert.equal(read(root, "first"), "1");
        assert.equal(existsSync(path.join(root, "last")), false);
    });
});

describe("fork:setup --clear-core-specs", () => {
    const specs = (root) =>
        ["core-kept", "core-edited", "product"].filter((id) =>
            existsSync(path.join(root, `specs/features/${id}.md`))
        );

    it("removes only the specs identical to a core version", () => {
        const root = createRepo();
        addFetchedCore(root, "base");
        write(root, "specs/features/core-edited.md", "edited by the fork\n");
        write(root, "specs/features/product.md", "product\n");
        git(root, "add", "-A");
        git(root, "commit", "--quiet", "-m", "product");
        const result = setup(root, "--yes", "--clear-core-specs");
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(specs(root), ["core-edited", "product"]);
        assert.equal(read(root, "specs/BACKLOG.md"), "backlog\n");
    });

    it("removes nothing without fetched core refs", () => {
        const root = createRepo();
        const without = setup(root, "--yes", "--clear-core-specs");
        assert.match(without.stdout, ADD_CORE);
        git(root, "remote", "add", "upstream", CORE_REPOSITORY_URL);
        const unfetched = setup(root, "--yes", "--clear-core-specs");
        assert.match(unfetched.stdout, FETCH_CORE);
        assert.deepEqual(specs(root), ["core-kept", "core-edited"]);
    });
});

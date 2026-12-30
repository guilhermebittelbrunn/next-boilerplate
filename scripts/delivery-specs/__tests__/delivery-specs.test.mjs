import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { run } from "../cli.mjs";
import { DELIVERY_SPEC_IDS, planDeliverySpecs } from "../specs.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..", "..", "..");
const TODAY = "2026-01-02";
const EXIT = { ok: 0, usage: 2 };
const GUIDE = /docs\/delivery\/(0\d-[\w-]+\.md)/;
const CORE_MESSAGE = /repositório do core/;
const DEPENDS_ON = /^depends_on: (.*)$/m;
const PLACEHOLDER = /undefined|\[object|\{\{/;
const APPROVED = /^status: approved$/m;
const WAITS_ORDERS = /^depends_on: \[orders\]$/m;
const TEAM_NOTE = /Nota da equipe\./;
const INFRA_KEPT = /já existe: specs\/features\/launch-infra\.md/;
const roots = [];

after(() =>
    Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
);

const plan = (override = {}) =>
    planDeliverySpecs({
        openSpecs: [],
        deliveredIds: [],
        status: "proposed",
        date: TODAY,
        ...override,
    });

const productSpec = (id) => ({
    id,
    content: `---\nid: ${id}\nstatus: approved\ndepends_on: []\n---\n`,
});

const createFork = async (origin = "https://github.com/acme/loja.git") => {
    const root = await mkdtemp(path.join(tmpdir(), "delivery-specs-"));
    roots.push(root);
    execFileSync("git", ["init", "--quiet", root]);
    execFileSync("git", ["-C", root, "remote", "add", "origin", origin]);
    await mkdir(path.join(root, "specs/features"), { recursive: true });
    return root;
};

const exec = async (root, argv = []) => {
    const lines = [];
    const code = await run({
        argv,
        root,
        today: TODAY,
        write: (line) => lines.push(line),
    });
    return { code, output: lines.join("\n") };
};

const readSpec = (root, id) =>
    readFile(path.join(root, `specs/features/${id}.md`), "utf8");

describe("planDeliverySpecs", () => {
    it("faz a primeira parte esperar o produto inteiro e encadeia as outras", () => {
        const specs = plan({
            openSpecs: [productSpec("orders"), productSpec("customers")],
        });
        const dependencies = specs.map(
            ({ content }) => DEPENDS_ON.exec(content)[1]
        );
        assert.deepEqual(dependencies, [
            "[customers, orders]",
            "[launch-security]",
            "[launch-infra]",
            "[launch-quality]",
            "[launch-docs]",
        ]);
    });

    it("aponta cada spec para um roteiro que existe", () => {
        for (const { content } of plan()) {
            const [, guide] = GUIDE.exec(content);
            assert.ok(existsSync(path.join(repoRoot, "docs/delivery", guide)));
        }
    });

    it("não deixa valor por preencher", () => {
        for (const { content } of plan()) {
            assert.doesNotMatch(content, PLACEHOLDER);
        }
    });

    it("pula a parte já entregue", () => {
        const [security, infra] = plan({ deliveredIds: ["launch-security"] });
        assert.equal(security.action, "delivered");
        assert.equal(infra.action, "create");
    });
});

describe("delivery:specs", () => {
    it("grava as cinco specs com o status pedido", async () => {
        const root = await createFork();
        const { code } = await exec(root, ["--status=approved"]);
        assert.equal(code, EXIT.ok);
        for (const id of DELIVERY_SPEC_IDS) {
            assert.match(await readSpec(root, id), APPROVED);
        }
    });

    it("na segunda vez só atualiza as dependências, sem perder a edição", async () => {
        const root = await createFork();
        await exec(root);
        const [first] = DELIVERY_SPEC_IDS;
        const file = path.join(root, `specs/features/${first}.md`);
        const edited = (await readSpec(root, first)).replace(
            "status: proposed",
            "status: approved"
        );
        await writeFile(file, `${edited}\nNota da equipe.\n`);
        await writeFile(
            path.join(root, "specs/features/orders.md"),
            productSpec("orders").content
        );

        const { output } = await exec(root);
        const updated = await readSpec(root, first);
        assert.match(updated, WAITS_ORDERS);
        assert.match(updated, APPROVED);
        assert.match(updated, TEAM_NOTE);
        assert.match(output, INFRA_KEPT);
    });

    it("recusa rodar no core", async () => {
        const root = await createFork(
            "https://github.com/guilhermebittelbrunn/next-boilerplate.git"
        );
        const { code, output } = await exec(root);
        assert.equal(code, EXIT.usage);
        assert.match(output, CORE_MESSAGE);
        assert.equal(
            existsSync(path.join(root, "specs/features/launch-security.md")),
            false
        );
    });

    it("recusa status desconhecido", async () => {
        const root = await createFork();
        const { code } = await exec(root, ["--status=done"]);
        assert.equal(code, EXIT.usage);
    });
});

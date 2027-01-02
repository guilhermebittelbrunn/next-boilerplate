import { existsSync, realpathSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { readRemotes } from "../fork-setup/cli.mjs";
import { isCoreCheckout } from "../fork-setup/core.mjs";
import { planDeliverySpecs, SPEC_STATUSES } from "./specs.mjs";

const SPECS_DIR = "specs/features";
const FEATURES_DIR = "docs/features";
const FRONTMATTER_ID = /^---\n[\s\S]*?^id:\s*([\w-]+)\s*$[\s\S]*?^---$/m;
const EXIT = { ok: 0, usage: 2 };
const USAGE = "Uso: pnpm delivery:specs [--status=proposed|approved]";
const LABEL = {
    create: "criada",
    update: "dependências atualizadas",
    keep: "já existe",
    delivered: "já entregue",
};

const readSpecs = async (root) => {
    const dir = path.join(root, SPECS_DIR);
    if (!existsSync(dir)) {
        return [];
    }
    const names = (await readdir(dir)).filter((name) => name.endsWith(".md"));
    const specs = await Promise.all(
        names.map(async (name) => {
            const content = await readFile(path.join(dir, name), "utf8");
            const id = FRONTMATTER_ID.exec(content)?.[1];
            return id ? [{ id, content }] : [];
        })
    );
    return specs.flat();
};

const readDeliveredIds = async (root) => {
    const dir = path.join(root, FEATURES_DIR);
    if (!existsSync(dir)) {
        return [];
    }
    const names = await readdir(dir);
    return names.filter((name) => existsSync(path.join(dir, name, "spec.md")));
};

const readStatus = (argv) => {
    try {
        const { status } = parseArgs({
            args: argv[0] === "--" ? argv.slice(1) : argv,
            options: { status: { type: "string", default: "proposed" } },
        }).values;
        return SPEC_STATUSES.includes(status) ? status : null;
    } catch {
        return null;
    }
};

export const run = async ({ argv, root, today, write }) => {
    const status = readStatus(argv);
    if (!status) {
        write(USAGE);
        return EXIT.usage;
    }
    if (isCoreCheckout(await readRemotes(root))) {
        write(
            "Este é o repositório do core. As specs de entrega são do produto: rode no fork, com o origin apontando para ele."
        );
        return EXIT.usage;
    }

    const plan = planDeliverySpecs({
        openSpecs: await readSpecs(root),
        deliveredIds: await readDeliveredIds(root),
        status,
        date: today,
    });
    await mkdir(path.join(root, SPECS_DIR), { recursive: true });
    for (const { id, action, content } of plan) {
        const file = `${SPECS_DIR}/${id}.md`;
        if (content) {
            await writeFile(path.join(root, file), content);
        }
        write(`${LABEL[action]}: ${file}`);
    }
    write(
        "\nO specs/BACKLOG.md não foi alterado. Quem chamou acrescenta as specs novas ao fim da fila."
    );
    return EXIT.ok;
};

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
    process.exitCode = await run({
        argv: process.argv.slice(2),
        root: path.join(import.meta.dirname, "..", ".."),
        today: new Date().toISOString().slice(0, "AAAA-MM-DD".length),
        write: (line) => console.info(line),
    });
}

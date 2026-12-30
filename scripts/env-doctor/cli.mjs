import { statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { runConnections } from "./connection.mjs";
import { diagnose } from "./diagnose.mjs";
import { readAppEnv } from "./envFiles.mjs";
import { readFeatures } from "./features.mjs";
import { counted, renderConnections, renderReport } from "./report.mjs";
import { VARIABLES } from "./rules.mjs";

const APPS = ["api", "app", "web"];
const USAGE =
    "Uso: pnpm run env:doctor [--production] [--connection] [--api=arquivo] [--app=arquivo] [--web=arquivo]";
const USAGE_EXIT_CODE = 2;
const CONNECTION_NOTICE =
    "Vou usar as credenciais dos arquivos acima para consultar Firebase, Stripe e Resend. São chamadas de leitura; nada é gravado.\n\n";

const parseOptions = () => {
    const args = process.argv.slice(2);
    try {
        return parseArgs({
            // pnpm forwards the `--` people type out of npm habit.
            args: args[0] === "--" ? args.slice(1) : args,
            options: {
                production: { type: "boolean" },
                connection: { type: "boolean" },
                api: { type: "string" },
                app: { type: "string" },
                web: { type: "string" },
            },
        }).values;
    } catch {
        return null;
    }
};

const isFile = (file) =>
    statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

const terminalNotices = (options) => {
    if (APPS.every((app) => options[app] !== undefined)) {
        return [];
    }
    const names = Object.keys(VARIABLES).filter(
        (name) => process.env[name] !== undefined
    );
    return names.length
        ? [
              `definidas no terminal, onde vencem o arquivo no Next: ${names.join(", ")}. Este diagnóstico leu só os arquivos.`,
          ]
        : [];
};

const usageError = (message) => {
    process.stderr.write(`${message}\n`);
    process.exitCode = USAGE_EXIT_CODE;
};

const main = async () => {
    const options = parseOptions();
    if (!options) {
        usageError(USAGE);
        return;
    }
    const missing = APPS.map((app) => options[app]).find(
        (file) => file !== undefined && !isFile(file)
    );
    if (missing !== undefined) {
        usageError(`Arquivo não encontrado: ${missing}. ${USAGE}`);
        return;
    }

    const production = Boolean(options.production);
    const files = {};
    const envs = {};
    for (const app of APPS) {
        const file = options[app] && path.resolve(options[app]);
        const read = readAppEnv({ app, file, production });
        files[app] = read.files;
        envs[app] = read.files.length ? read.values : null;
    }

    const issues = diagnose(envs, { production });
    const report = renderReport({
        production,
        files,
        issues,
        notices: terminalNotices(options),
        features: readFeatures(envs),
    });
    process.stdout.write(report.text);

    let { errors, warnings } = report;
    if (options.connection) {
        process.stdout.write(CONNECTION_NOTICE);
        const connections = await runConnections(envs, issues);
        process.stdout.write(renderConnections(connections));
        errors += connections.filter((item) => item.level === "erro").length;
        warnings += connections.filter((item) => item.level === "aviso").length;
    }
    process.stdout.write(
        `${counted(errors, "erro")}, ${counted(warnings, "aviso")}.\n`
    );
    process.exitCode = errors ? 1 : 0;
};

// `| head` closes the pipe while the connection checks are still running.
process.stdout.on("error", (error) => {
    if (error.code !== "EPIPE") {
        throw error;
    }
});

await main();

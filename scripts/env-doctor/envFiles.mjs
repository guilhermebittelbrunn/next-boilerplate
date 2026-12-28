import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withEnv } from "./codebase.mjs";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

// `@next/env` is what Next itself reads the files with; it is reached through
// `next` so this workspace needs no dependency of its own.
const require = createRequire(import.meta.url);
const fromApi = createRequire(path.join(REPO_ROOT, "apps/api/package.json"));
const { loadEnvConfig, processEnv } = require(
    createRequire(fromApi.resolve("next/package.json")).resolve("@next/env")
);

const silentLog = { info: () => null, error: () => null };

// Surrounding spaces stay: `" sk_..."` breaks in the app, so it has to show up.
const filled = (values = {}) =>
    Object.fromEntries(
        Object.entries(values).filter(([, value]) => value?.trim())
    );

export const readAppEnv = ({ app, file, production, root = REPO_ROOT }) => {
    if (file) {
        const contents = readFileSync(file, "utf8");
        const [, values] = withEnv({}, () =>
            processEnv(
                [{ path: file, contents, env: {} }],
                root,
                silentLog,
                true
            )
        );
        return { files: [path.relative(root, file)], values: filled(values) };
    }
    const dir = path.join(root, "apps", app);
    const { parsedEnv, loadedEnvFiles } = withEnv({}, () =>
        loadEnvConfig(dir, !production, silentLog, true)
    );
    return {
        files: loadedEnvFiles.map((loaded) =>
            path.relative(root, path.resolve(dir, loaded.path))
        ),
        values: filled(parsedEnv),
    };
};

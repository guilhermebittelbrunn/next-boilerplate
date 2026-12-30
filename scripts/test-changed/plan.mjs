const DOC_FILE = /\.(md|mdx)$/;
const WHOLE_SUITE_FILE =
    /^(package\.json|tsconfig\.json|vitest\.(config|setup)\.\w+)$/;
const GRAPH_FILE = /\.(ts|tsx|mts|js|jsx|mjs|json|css)$/;
const DATABASE_CONTRACT =
    /^(firebase\.json|firestore\.rules|firestore\.indexes\.json|storage\.rules)$/;
const EMULATOR_CONFIG = "vitest.emulator.config.mts";
const EMULATOR_FILE =
    /(\.emulator\.test\.ts|\.emulator-setup\.ts|\/repositories\/[^/]+\.ts)$/;

const SCRIPT_PACKAGE_FILE =
    /^scripts\/(env-doctor|vercel-provision|production-smoke)\//;

const isInside = (file, dir) => file.startsWith(`${dir}/`);

const dependsOnEverything = (files, workspaces) => {
    if (files.includes("vitest.config.mts")) {
        return true;
    }
    if (!files.includes("pnpm-lock.yaml")) {
        return false;
    }
    // A lockfile that moved together with one workspace manifest only affects that
    // workspace; on its own, or with the root manifest, any of them may have changed.
    return (
        files.includes("package.json") ||
        !workspaces.some(({ dir }) => files.includes(`${dir}/package.json`))
    );
};

const dependentsOf = (name, workspaces) => {
    const found = new Set();
    const queue = [name];
    while (queue.length > 0) {
        const current = queue.shift();
        for (const workspace of workspaces) {
            if (
                workspace.dependencies.includes(current) &&
                !found.has(workspace.name)
            ) {
                found.add(workspace.name);
                queue.push(workspace.name);
            }
        }
    }
    return found;
};

const planEmulator = (files, api, everything) => {
    if (!api) {
        return null;
    }
    const own = files.filter((file) => isInside(file, api.dir));
    const relative = own.map((file) => file.slice(api.dir.length + 1));
    if (
        everything ||
        files.some((file) => DATABASE_CONTRACT.test(file)) ||
        relative.includes(EMULATOR_CONFIG)
    ) {
        return { mode: "all", files: [] };
    }
    if (!relative.some((file) => EMULATOR_FILE.test(file))) {
        return null;
    }
    return {
        mode: "related",
        files: relative.filter((file) => GRAPH_FILE.test(file)),
    };
};

const ownSuites = (code, workspaces, everything) => {
    const suites = new Map();
    for (const workspace of workspaces) {
        const own = code
            .filter((file) => isInside(file, workspace.dir))
            .map((file) => file.slice(workspace.dir.length + 1));
        if (everything || own.some((file) => WHOLE_SUITE_FILE.test(file))) {
            suites.set(workspace.name, { mode: "all", files: [] });
            continue;
        }
        const reachable = own.filter((file) => GRAPH_FILE.test(file));
        if (reachable.length > 0) {
            suites.set(workspace.name, { mode: "related", files: reachable });
        }
    }
    return suites;
};

/** Changed source of each package, keyed by the workspace that consumes it. */
const consumedSources = (code, workspaces) => {
    const consumed = new Map();
    for (const { name, dir } of workspaces) {
        const source = code.filter(
            (file) =>
                isInside(file, dir) &&
                GRAPH_FILE.test(file) &&
                !file.includes("/__tests__/")
        );
        if (source.length === 0) {
            continue;
        }
        for (const consumer of dependentsOf(name, workspaces)) {
            consumed.set(consumer, [
                ...(consumed.get(consumer) ?? []),
                ...source,
            ]);
        }
    }
    return consumed;
};

/**
 * Following the module graph across packages selects almost the whole repository, because
 * every screen and route reaches the dictionary and the SDK types. So each workspace runs
 * what reaches its own changed files, and the consumers of a changed package are reported
 * instead of run, unless `consumers` asks for them.
 *
 * @param {{
 *   files: string[],
 *   workspaces: { name: string, dir: string, dependencies: string[], emulator?: boolean }[],
 *   consumers?: boolean,
 * }} input
 */
export const planChangedTests = ({ files, workspaces, consumers = false }) => {
    const code = files.filter((file) => !DOC_FILE.test(file));
    const everything = dependsOnEverything(code, workspaces);
    const suites = ownSuites(code, workspaces, everything);
    const left = [];

    for (const [name, sources] of consumedSources(code, workspaces)) {
        const suite = suites.get(name);
        if (suite?.mode === "all") {
            continue;
        }
        if (!consumers) {
            left.push(name);
            continue;
        }
        const { dir } = workspaces.find((item) => item.name === name);
        const upwards = "../".repeat(dir.split("/").length);
        suites.set(name, {
            mode: "related",
            files: [
                ...(suite?.files ?? []),
                ...sources.map((file) => `${upwards}${file}`),
            ],
        });
    }

    return {
        suites: workspaces
            .filter(({ name }) => suites.has(name))
            .map(({ name, dir }) => ({ name, dir, ...suites.get(name) })),
        emulator: planEmulator(
            code,
            workspaces.find(({ emulator }) => emulator),
            everything
        ),
        scriptPackages: code.length > 0,
        rootScripts: code.some(
            (file) =>
                file.startsWith("scripts/") && !SCRIPT_PACKAGE_FILE.test(file)
        ),
        leftToCi: left.sort(),
    };
};

/** Half of the cores, so two runs on the same machine still fit. */
export const workersFor = (cores) => Math.max(1, Math.floor(cores / 2));

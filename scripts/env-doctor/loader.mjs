import path from "node:path";

const REPO_ROOT = new URL("../../", import.meta.url);
const SHIMS = new URL("./shims.mjs", import.meta.url).href;
const SHIMMED = new Set(["@t3-oss/env-nextjs", "server-only", "@/env"]);
const REPO_PACKAGE = /^@repo\/([^/]+)\/(.+)$/;

export const resolve = (specifier, context, nextResolve) => {
    if (SHIMMED.has(specifier)) {
        return { url: SHIMS, format: "module", shortCircuit: true };
    }
    const match = REPO_PACKAGE.exec(specifier);
    if (match) {
        const target = `packages/${match[1]}/${match[2]}.ts`;
        return nextResolve(new URL(target, REPO_ROOT).href, context);
    }
    const lacksExtension =
        specifier.startsWith(".") && path.extname(specifier) === "";
    return nextResolve(lacksExtension ? `${specifier}.ts` : specifier, context);
};

export const load = (url, context, nextLoad) =>
    url.endsWith(".ts")
        ? nextLoad(url, { ...context, format: "module-typescript" })
        : nextLoad(url, context);

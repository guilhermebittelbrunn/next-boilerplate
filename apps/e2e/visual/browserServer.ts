import { createRequire } from "node:module";
import path from "node:path";

const DEFAULT_BROWSER_PORT = 3030;
const port = Number(process.env.VISUAL_BROWSER_PORT) || DEFAULT_BROWSER_PORT;

// pnpm only exposes direct dependencies, so playwright-core is reached through the
// chain that depends on it.
const requireFromHere = createRequire(import.meta.url);
const playwrightTest = requireFromHere.resolve("@playwright/test/package.json");
const playwright = createRequire(playwrightTest).resolve(
    "playwright/package.json"
);
const playwrightCore = createRequire(playwright).resolve(
    "playwright-core/package.json"
);
const { version } = requireFromHere(playwrightTest) as { version: string };

const BROWSER_IMAGE = `mcr.microsoft.com/playwright:v${version}-noble`;
export const BROWSER_HTTP_URL = `http://127.0.0.1:${port}/`;
export const BROWSER_WS_URL = `ws://127.0.0.1:${port}/`;

// The server has no authentication, so the port is published on the loopback only. The
// platform is pinned because a reference drawn on arm64 is not the image CI would draw.
export const BROWSER_COMMAND = [
    "docker run --rm --init --ipc=host",
    "--platform linux/amd64",
    `-p 127.0.0.1:${port}:${port}`,
    `-v "${path.dirname(playwrightCore)}:/playwright-core:ro"`,
    "--user pwuser --workdir /home/pwuser",
    BROWSER_IMAGE,
    `node /playwright-core/cli.js run-server --port ${port} --host 0.0.0.0`,
].join(" ");

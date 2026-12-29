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

// The server swallows SIGTERM while a browser is open, so a shell takes the signal in its
// place. That shell also leaves when stdin closes, which is what still stops the container
// after the docker client, or the Playwright runner itself, is killed.
const RUN_SERVER = [
    "exec 3<&0;",
    "cat <&3 >/dev/null &",
    `node /playwright-core/cli.js run-server --port ${port} --host 0.0.0.0 &`,
    "wait -n",
].join(" ");

// The server has no authentication, so the port is published on the loopback only. The
// platform is pinned because a reference drawn on arm64 is not the image CI would draw.
export const BROWSER_COMMAND = [
    "docker run --rm --init -i --ipc=host",
    "--platform linux/amd64",
    `-p 127.0.0.1:${port}:${port}`,
    `-v "${path.dirname(playwrightCore)}:/playwright-core:ro"`,
    "--user pwuser --workdir /home/pwuser",
    BROWSER_IMAGE,
    `bash -c "${RUN_SERVER}"`,
].join(" ");

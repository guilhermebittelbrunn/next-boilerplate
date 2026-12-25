import { defineConfig, devices } from "@playwright/test";
import base from "../playwright.config";
import { AUTH_STATE } from "../support/paths";
import {
    BROWSER_COMMAND,
    BROWSER_HTTP_URL,
    BROWSER_WS_URL,
} from "./browserServer";

const isCi = Boolean(process.env.CI);

// The first run downloads an image of almost 1 GB.
const IMAGE_PULL_TIMEOUT = 900_000;

// Under amd64 emulation the dev bundle takes well over the suite's usual 30 s to load
// and hydrate.
const EMULATED_ASSERTION_TIMEOUT = 120_000;
const EMULATED_TEST_TIMEOUT = 300_000;

// Tall enough for any section to fit without scrolling, so neither the sticky navbar
// nor the back-to-top button ever covers the one being captured.
const CAPTURE_HEIGHT = 3000;

const DESKTOP = {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: CAPTURE_HEIGHT },
    storageState: AUTH_STATE.common,
};

const PHONE = {
    ...devices["Pixel 7"],
    viewport: { width: 390, height: CAPTURE_HEIGHT },
    deviceScaleFactor: 1,
    storageState: AUTH_STATE.common,
};

// The playground only renders its AI section when the API reports a provider. Availability
// just reads these two values, so no request ever leaves the machine.
const FAKE_AI_PROVIDER = { AI_API_KEY: "visual", AI_MODEL: "visual" };

const webServers = [base.webServer ?? []]
    .flat()
    .map((server) =>
        server.name === "api"
            ? { ...server, env: { ...server.env, ...FAKE_AI_PROVIDER } }
            : server
    );

export default defineConfig({
    ...base,
    testDir: ".",
    outputDir: "../visual-results",
    snapshotPathTemplate: "{testDir}/references/{projectName}/{arg}{ext}",
    // A false alarm has to show up: a retry would hide how often the comparison lies.
    retries: 0,
    timeout: EMULATED_TEST_TIMEOUT,
    reporter: [
        ["list"],
        ["html", { open: "never", outputFolder: "../visual-report" }],
        ["json", { outputFile: "../visual-results/results.json" }],
    ],
    expect: {
        ...base.expect,
        timeout: EMULATED_ASSERTION_TIMEOUT,
        toHaveScreenshot: {
            // The default, 0.2, ignores a border that vanishes into a card in the dark
            // theme; that pair only counts as different below 0.07.
            threshold: 0.02,
            maxDiffPixels: 0,
            stylePath: "./visual.css",
        },
    },
    use: {
        ...base.use,
        contextOptions: { reducedMotion: "reduce" },
        connectOptions: {
            wsEndpoint: BROWSER_WS_URL,
            // Lets the browser in the container reach the servers on this machine.
            exposeNetwork: "<loopback>",
        },
        trace: "off",
        video: "off",
        screenshot: "off",
    },
    projects: [
        {
            name: "setup",
            testDir: "../tests",
            testMatch: /global\.setup\.ts/,
            retries: isCi ? 1 : 0,
            use: { trace: "retain-on-failure" },
        },
        { name: "light", use: DESKTOP, dependencies: ["setup"] },
        {
            name: "dark",
            use: { ...DESKTOP, colorScheme: "dark" },
            dependencies: ["setup"],
        },
        { name: "mobile", use: PHONE, dependencies: ["setup"] },
    ],
    webServer: [
        {
            name: "browser",
            command: BROWSER_COMMAND,
            url: BROWSER_HTTP_URL,
            reuseExistingServer: false,
            // The default SIGKILL would take down the docker client and leave the
            // container running and holding the port.
            gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
            timeout: IMAGE_PULL_TIMEOUT,
            stdout: "pipe",
        },
        ...webServers,
    ],
});

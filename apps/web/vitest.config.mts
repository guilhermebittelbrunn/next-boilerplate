import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig } from "vitest/config";

const serverOnlyEntry = createRequire(
    path.resolve(__dirname, "../../packages/internationalization/package.json")
).resolve("server-only");

export default defineConfig({
    // Pages are rendered in tests without the React plugin, so JSX needs the automatic
    // runtime that Next applies in the build.
    esbuild: { jsx: "automatic" },
    // `vitest related` parses every module it reaches, and only the Next build compiles MDX.
    plugins: [
        {
            name: "mdx-stub",
            enforce: "pre",
            transform: (_code, id) =>
                id.endsWith(".mdx")
                    ? "export const metadata = {}; export default () => null;"
                    : undefined,
        },
    ],
    test: {
        environment: "node",
        setupFiles: ["./vitest.setup.ts"],
        // The 5s default is a wall-clock budget, and this suite mounts dozens of
        // environments in parallel: a test doing ~300ms of real work has been observed
        // taking 7s purely waiting to be scheduled. Loose enough not to produce a false
        // negative, tight enough to still catch a genuine hang.
        testTimeout: 20_000,
        // The Vercel build runs these tests with the project's variables loaded, CI runs
        // them without. The layout default (`split`) is the baseline here; a test that
        // needs `single` sets it with `vi.stubEnv`.
        env: {
            NEXT_PUBLIC_APP_LAYOUT: "",
            APP_ZONE_URL: "",
            NEXT_PUBLIC_DEFAULT_LOCALE: "",
            NEXT_PUBLIC_LAUNCH_LOCALES: "",
        },
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./"),
            "@repo": path.resolve(__dirname, "../../packages"),
            // Outside the `react-server` condition the package throws on import by design,
            // and its `exports` map hides `empty.js`, so the alias points at the file itself.
            "server-only": path.join(path.dirname(serverOnlyEntry), "empty.js"),
        },
    },
});

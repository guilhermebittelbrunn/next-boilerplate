import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        // The 5s default is a wall-clock budget, and this suite mounts dozens of
        // environments in parallel: a test doing ~300ms of real work has been observed
        // taking 7s purely waiting to be scheduled. Loose enough not to produce a false
        // negative, tight enough to still catch a genuine hang.
        testTimeout: 20_000,
        // The Vercel build runs these tests with the project's variables loaded, CI runs
        // them without. The layout default (`split`) is the baseline here; a test that
        // needs `single` sets it with `vi.stubEnv`.
        env: { NEXT_PUBLIC_APP_LAYOUT: "", APP_ZONE_URL: "" },
    },
    resolve: {
        // The source imports deep paths of sibling packages that their `exports` maps do
        // not list; the apps resolve them the same way.
        alias: {
            "@repo": path.resolve(__dirname, ".."),
        },
    },
});

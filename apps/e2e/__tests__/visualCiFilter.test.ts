import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WORKFLOW = path.join(__dirname, "../../../.github/workflows/ci.yml");
const FILTER = /^\s*appearance='(.+)'$/m.exec(
    readFileSync(WORKFLOW, "utf8")
)?.[1];

const runsComparison = (file: string) =>
    !file.includes("/__tests__/") && new RegExp(FILTER ?? "$^").test(file);

describe.skipIf(!FILTER)("CI filter of the visual comparison", () => {
    it.each([
        "packages/design-system/styles/globals.css",
        "apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx",
        "apps/app/shared/components/ui/Footer.tsx",
        "apps/e2e/visual/references/light/ai.png",
        ".github/workflows/ci.yml",
    ])("runs for %s", (file) => {
        expect(runsComparison(file)).toBe(true);
    });

    it.each([
        "apps/api/app/(routes)/entities/route.ts",
        "packages/sdk/src/index.ts",
        "pnpm-lock.yaml",
        "packages/design-system/__tests__/button.test.tsx",
        "apps/web/app/page.tsx",
    ])("stays off for %s", (file) => {
        expect(runsComparison(file)).toBe(false);
    });
});

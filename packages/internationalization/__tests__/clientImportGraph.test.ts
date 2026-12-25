import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { findTranslationImports } from "../testing/clientImportGraph";

const root = mkdtempSync(join(tmpdir(), "client-graph-"));
const appDir = join(root, "app");

mkdirSync(appDir);
mkdirSync(join(root, "shared"));
writeFileSync(
    join(appDir, "layout.tsx"),
    'import { Banner } from "../shared/banner";\nexport default Banner;\n'
);
writeFileSync(
    join(root, "shared/banner.tsx"),
    '"use client";\nimport { globalTranslations } from "@repo/internationalization/translations/global";\nexport const Banner = () => globalTranslations.en;\n'
);

afterAll(() => {
    rmSync(root, { recursive: true, force: true });
});

describe("findTranslationImports", () => {
    it("acusa componente client de fora do app montado só por um arquivo de servidor", () => {
        const { clientFiles, chains } = findTranslationImports(appDir);

        expect(clientFiles).toBe(1);
        expect(chains).toHaveLength(1);
        expect(chains[0]).toContain("shared/banner.tsx -> ");
    });
});

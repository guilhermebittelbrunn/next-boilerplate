import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planChangedTests, workersFor } from "../plan.mjs";

const workspaces = [
    { name: "@repo/i18n", dir: "packages/i18n", dependencies: [] },
    { name: "@repo/sdk", dir: "packages/sdk", dependencies: ["@repo/i18n"] },
    {
        name: "api",
        dir: "apps/api",
        dependencies: ["@repo/sdk"],
        emulator: true,
    },
    { name: "web", dir: "apps/web", dependencies: ["@repo/i18n"] },
];

const plan = (files, options) =>
    planChangedTests({ files, workspaces, ...options });
const suiteNames = (result) => result.suites.map(({ name }) => name);

describe("planChangedTests", () => {
    it("roda só o workspace alterado, com os arquivos relativos a ele", () => {
        const result = plan(["apps/api/app/(routes)/entities/route.ts"]);
        assert.deepEqual(result.suites, [
            {
                name: "api",
                dir: "apps/api",
                mode: "related",
                files: ["app/(routes)/entities/route.ts"],
            },
        ]);
        assert.equal(result.emulator, null);
        assert.deepEqual(result.leftToCi, []);
    });

    it("não roda nada quando só a documentação mudou", () => {
        const result = plan(["docs/SETUP.md", "apps/web/README.md"]);
        assert.deepEqual(result.suites, []);
        assert.equal(result.scriptPackages, false);
        assert.equal(result.rootScripts, false);
        assert.equal(result.emulator, null);
    });

    it("deixa para o CI os consumidores, diretos e indiretos, de um pacote", () => {
        const result = plan(["packages/i18n/translations/a.ts"]);
        assert.deepEqual(suiteNames(result), ["@repo/i18n"]);
        assert.deepEqual(result.leftToCi, ["@repo/sdk", "api", "web"]);
    });

    it("inclui os consumidores quando pedido, sem repetir o que é deles", () => {
        const result = plan(
            ["packages/i18n/translations/a.ts", "apps/api/proxy.ts"],
            { consumers: true }
        );
        assert.deepEqual(suiteNames(result), [
            "@repo/i18n",
            "@repo/sdk",
            "api",
            "web",
        ]);
        assert.deepEqual(result.suites[2].files, [
            "proxy.ts",
            "../../packages/i18n/translations/a.ts",
        ]);
        assert.deepEqual(result.leftToCi, []);
    });

    it("não cobra consumidores quando só o teste do pacote mudou", () => {
        const result = plan(["packages/i18n/__tests__/a.test.ts"]);
        assert.deepEqual(suiteNames(result), ["@repo/i18n"]);
        assert.deepEqual(result.leftToCi, []);
    });

    it("roda a suíte inteira do workspace quando a configuração dele muda", () => {
        for (const file of [
            "package.json",
            "tsconfig.json",
            "vitest.config.mts",
            "vitest.setup.ts",
        ]) {
            const result = plan([`apps/web/${file}`, "apps/web/a.ts"]);
            assert.deepEqual(result.suites, [
                { name: "web", dir: "apps/web", mode: "all", files: [] },
            ]);
        }
    });

    it("limita o lockfile ao workspace cujo manifesto mudou junto", () => {
        const result = plan(["pnpm-lock.yaml", "apps/web/package.json"]);
        assert.deepEqual(suiteNames(result), ["web"]);
    });

    it("roda tudo quando o lockfile muda sozinho ou com o manifesto da raiz", () => {
        for (const files of [
            ["pnpm-lock.yaml"],
            ["pnpm-lock.yaml", "package.json", "apps/web/package.json"],
            ["vitest.config.mts"],
        ]) {
            const result = plan(files);
            assert.equal(result.suites.length, workspaces.length);
            assert.ok(result.suites.every(({ mode }) => mode === "all"));
            assert.equal(result.emulator.mode, "all");
        }
    });

    it("sobe o emulador inteiro quando regras ou índices mudam", () => {
        for (const file of [
            "firebase.json",
            "firestore.rules",
            "firestore.indexes.json",
            "storage.rules",
            "apps/api/vitest.emulator.config.mts",
        ]) {
            assert.deepEqual(plan([file]).emulator, { mode: "all", files: [] });
        }
    });

    it("sobe o emulador só para o que alcança o repositório ou o teste alterado", () => {
        assert.deepEqual(
            plan(["apps/api/(shared)/repositories/entity.repository.ts"])
                .emulator,
            {
                mode: "related",
                files: ["(shared)/repositories/entity.repository.ts"],
            }
        );
        assert.equal(
            plan(["apps/api/__tests__/a.emulator.test.ts"]).emulator.mode,
            "related"
        );
    });

    it("separa os scripts da raiz dos que são pacotes", () => {
        assert.equal(plan(["scripts/kickoff/brand.mjs"]).rootScripts, true);
        assert.equal(plan(["scripts/env-doctor/rules.mjs"]).rootScripts, false);
        assert.equal(
            plan(["scripts/env-doctor/rules.mjs"]).scriptPackages,
            true
        );
    });
});

describe("workersFor", () => {
    it("usa metade dos núcleos e nunca zero", () => {
        const half = 4;
        assert.equal(workersFor(half * 2), half);
        assert.equal(workersFor(1), 1);
    });
});

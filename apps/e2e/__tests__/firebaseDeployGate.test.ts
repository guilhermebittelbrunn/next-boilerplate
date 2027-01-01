import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WORKFLOW = path.join(__dirname, "../../../.github/workflows/ci.yml");
const source = readFileSync(WORKFLOW, "utf8");
const GATE_SCRIPT = /- id: firebase\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/;
const FORCED_DEPLOY = /(firebase|firestore).*--force/;

const script = GATE_SCRIPT.exec(source)?.[1];

const runGate = (provider: string, account: string, hasKey: boolean) => {
    const directory = mkdtempSync(path.join(tmpdir(), "firebase-gate-"));
    const output = path.join(directory, "output");
    writeFileSync(output, "");
    try {
        const log = execFileSync("bash", ["-e", "-c", script ?? "exit 1"], {
            encoding: "utf8",
            env: {
                PATH: process.env.PATH,
                GITHUB_OUTPUT: output,
                PROVIDER: provider,
                ACCOUNT: account,
                HAS_KEY: String(hasKey),
            },
        });
        return { output: readFileSync(output, "utf8").trim(), log };
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
};

describe.skipIf(!source.includes("firebase-deploy:"))(
    "CI gate of the Firebase deploy",
    () => {
        it.each([
            ["the federation", "provider", "account", false],
            ["the federation and a forgotten key", "provider", "account", true],
            ["only a key", "", "", true],
        ])("publishes with %s", (_, provider, account, hasKey) => {
            expect(runGate(provider, account, hasKey).output).toBe(
                "ready=true"
            );
        });

        it.each([
            ["nothing configured", "", "", false],
            ["only the provider", "provider", "", false],
            ["only the account", "", "account", false],
            ["half a federation and a key", "provider", "", true],
        ])("skips with a notice with %s", (_, provider, account, hasKey) => {
            const { output, log } = runGate(provider, account, hasKey);

            expect(output).toBe("ready=false");
            expect(log).toContain("::notice title=Firebase deploy skipped::");
        });

        it("never forces a deploy, which would delete indexes", () => {
            expect(source).not.toMatch(FORCED_DEPLOY);
        });
    }
);

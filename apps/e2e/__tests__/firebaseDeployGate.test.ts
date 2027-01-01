import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WORKFLOW = path.join(__dirname, "../../../.github/workflows/ci.yml");
const source = readFileSync(WORKFLOW, "utf8");
const GATE_SCRIPT = /- id: firebase\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/;
const FORCED_DEPLOY = /(firebase|firestore).*--force/;
const RERUN_SCRIPT =
    /- if: github\.run_attempt > 1\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/;
const DEPLOY_JOB = /^ {2}firebase-deploy:\n(?:(?: {4}.*)?(?:\n|$))+/m;
const DEPLOY_NEEDS = /^ {4}needs: \[(.+)\]$/m;
const DEPLOY_COMMAND =
    /pnpm (?:exec firebase deploy|firestore:indexes:free-plan) .*$/gm;
const READ_ONLY_WORKFLOW = /^permissions:\n {2}contents: read\n\n/m;
const PROJECT_OF_THE_IDENTITY =
    /--project "\$\{GOOGLE_CLOUD_PROJECT:\?\}" --non-interactive$/;
const CANCEL_ONLY_PULL_REQUESTS =
    /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}\n/;
const JOB_HEADER = /^(?= {2}[\w-]+:$)/m;

const script = GATE_SCRIPT.exec(source)?.[1];
const rerunScript = RERUN_SCRIPT.exec(source)?.[1];
const deployJob = DEPLOY_JOB.exec(source)?.[0] ?? "";
const needed = DEPLOY_NEEDS.exec(deployJob)?.[1].split(", ") ?? [];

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

const runRerunGuard = (gh: string) => {
    const directory = mkdtempSync(path.join(tmpdir(), "firebase-rerun-"));
    writeFileSync(path.join(directory, "gh"), `#!/bin/sh\n${gh}\n`, {
        mode: 0o755,
    });
    try {
        return spawnSync("bash", ["-e", "-c", rerunScript ?? "exit 2"], {
            encoding: "utf8",
            env: {
                PATH: `${directory}${path.delimiter}${process.env.PATH}`,
                GITHUB_REPOSITORY: "owner/repository",
                GITHUB_SHA: "abc123",
            },
        });
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
};

describe.skipIf(!source.includes("firebase-deploy:"))(
    "CI job of the Firebase deploy",
    () => {
        it("runs only on main and with an identity", () => {
            expect(deployJob).toContain(
                "if: github.ref == 'refs/heads/main' && needs.changes.outputs.firebase == 'true'\n"
            );
        });

        it("waits for every required check", () => {
            expect(needed).toEqual(
                expect.arrayContaining([
                    "changes",
                    "verify",
                    "e2e",
                    "secrets",
                    "audit",
                ])
            );
        });

        it("gets the identity token that the checks before it do not", () => {
            const jobs = source.split(JOB_HEADER);

            expect(source).toMatch(READ_ONLY_WORKFLOW);
            expect(deployJob).toContain("id-token: write");
            for (const name of needed) {
                const job = jobs.find((block) =>
                    block.startsWith(`  ${name}:\n`)
                );
                expect(job).toBeDefined();
                expect(job).not.toContain("id-token");
            }
        });

        it("publishes one target at a time, rules first, to the project of the identity", () => {
            const commands = deployJob.match(DEPLOY_COMMAND) ?? [];

            expect(
                commands.map((command) => command.split(" --project ")[0])
            ).toEqual([
                "pnpm exec firebase deploy --only firestore:rules",
                "pnpm exec firebase deploy --only firestore:indexes",
                "pnpm firestore:indexes:free-plan",
                "pnpm exec firebase deploy --only storage",
            ]);
            for (const command of commands) {
                expect(command).toMatch(PROJECT_OF_THE_IDENTITY);
            }
        });

        it("lets a newer push cancel only pull request runs", () => {
            expect(source).toMatch(CANCEL_ONLY_PULL_REQUESTS);
        });

        it("re-runs only while the commit is still the tip of main", () => {
            expect(runRerunGuard("echo abc123").status).toBe(0);
        });

        it("refuses to re-run once main has moved on", () => {
            const { status, stdout } = runRerunGuard("echo def456");

            expect(status).toBe(1);
            expect(stdout).toContain("::error::main has moved on");
        });

        it("refuses to re-run when the tip of main cannot be read", () => {
            expect(runRerunGuard("exit 1").status).not.toBe(0);
        });
    }
);

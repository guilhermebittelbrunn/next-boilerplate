import { spawnSync } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const VISUAL = path.join(__dirname, "../visual");

const capture = (status: string, attachments: { name: string }[] = []) => ({
    specs: [
        {
            title: "ds-button",
            tests: [
                {
                    projectName: "light",
                    status,
                    results: [{ attachments }],
                },
            ],
        },
    ],
});

// The script resolves its input next to itself, so it runs from a copy.
describe.skipIf(!existsSync(VISUAL))("visual report script", () => {
    let root = "";

    const run = (results?: object) => {
        root = mkdtempSync(path.join(tmpdir(), "visual-report-"));
        for (const file of ["report.mjs", "summary.mjs"]) {
            cpSync(path.join(VISUAL, file), path.join(root, "visual", file));
        }
        if (results) {
            mkdirSync(path.join(root, "visual-results"));
            writeFileSync(
                path.join(root, "visual-results/results.json"),
                JSON.stringify(results)
            );
        }
        const output = path.join(root, "output");
        writeFileSync(output, "");
        const { status } = spawnSync(
            process.execPath,
            [path.join(root, "visual/report.mjs")],
            {
                env: {
                    ...process.env,
                    GITHUB_OUTPUT: output,
                    GITHUB_STEP_SUMMARY: "",
                },
            }
        );
        return { status, output: readFileSync(output, "utf8") };
    };

    afterEach(() => {
        rmSync(root, { recursive: true, force: true });
    });

    it("exits with success and names the sections that changed", () => {
        const changed = capture("unexpected", [
            { name: "ds-button-actual.png" },
        ]);

        expect(run({ suites: [changed] })).toEqual({
            status: 0,
            output: "changed=1\nsections=ds-button\n",
        });
    });

    it("fails without outputs when a capture was never compared", () => {
        expect(run({ suites: [capture("unexpected")] })).toEqual({
            status: 1,
            output: "",
        });
    });

    it("fails without outputs when there is no results file", () => {
        expect(run()).toEqual({ status: 1, output: "" });
    });
});

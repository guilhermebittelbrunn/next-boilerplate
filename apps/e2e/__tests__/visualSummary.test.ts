import { describe, expect, it } from "vitest";
import { renderSummary, summarizeResults } from "../visual/summary.mjs";

const run = (
    title: string,
    projectName: string,
    status = "expected",
    attachments: string[] = []
) => ({
    title,
    tests: [
        {
            projectName,
            status,
            results: [{ attachments: attachments.map((name) => ({ name })) }],
        },
    ],
});

const report = (specs: ReturnType<typeof run>[], errors: string[] = []) => ({
    errors: errors.map((message) => ({ message })),
    suites: [{ specs: [], suites: [{ specs }] }],
});

const changedRun = (title: string, projectName: string) =>
    run(title, projectName, "unexpected", [`${title}-actual.png`]);

describe("summarizeResults", () => {
    it("reports an unchanged run with no problem", () => {
        const summary = summarizeResults(
            report([
                run("sign in", "setup"),
                run("tokens", "light"),
                run("tokens", "dark"),
            ])
        );

        expect(summary).toMatchObject({
            changed: [],
            compared: 2,
            problems: [],
        });
    });

    it("counts a section once across variants and does not treat it as a problem", () => {
        const summary = summarizeResults(
            report([
                changedRun("ds-button", "light"),
                changedRun("ds-button", "dark"),
                run("ds-button", "mobile"),
            ])
        );

        expect(summary).toMatchObject({
            changed: ["ds-button"],
            compared: 3,
            problems: [],
        });
        expect(renderSummary(summary)).toContain(
            "| ds-button | 🟡 changed | 🟡 changed | ✅ |"
        );
    });

    it.each([
        [
            "a failure that drew nothing",
            report([
                run("tokens", "light"),
                run("navbar", "light", "unexpected"),
            ]),
        ],
        [
            "a failed setup",
            report([
                run("sign in", "setup", "unexpected"),
                run("tokens", "light", "skipped"),
            ]),
        ],
        ["an empty report", report([])],
        [
            "an error outside the tests",
            report([run("tokens", "light")], ["docker: not found"]),
        ],
    ])("refuses to trust %s", (_case, results) => {
        expect(summarizeResults(results).problems).not.toEqual([]);
    });
});

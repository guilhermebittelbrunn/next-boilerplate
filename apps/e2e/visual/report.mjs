import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderSummary, summarizeResults } from "./summary.mjs";

const RESULTS = fileURLToPath(
    new URL("../visual-results/results.json", import.meta.url)
);

const summary = summarizeResults(JSON.parse(readFileSync(RESULTS, "utf8")));
const markdown = renderSummary(summary);

process.stdout.write(markdown);
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

// No outputs on failure: a partial count would read as a finished comparison.
if (summary.problems.length > 0) {
    process.exitCode = 1;
} else if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
        process.env.GITHUB_OUTPUT,
        `changed=${summary.changed.length}\nsections=${summary.changed.join(", ")}\n`
    );
}

const VARIANTS = ["light", "dark", "mobile"];

const PASSED = new Set(["expected", "flaky"]);
const SAME = "✅";
const CHANGED = "🟡 changed";
const NOT_COMPARED = "🔴 not compared";

const testsOf = (suite) => [
    ...(suite.specs ?? []).flatMap((spec) =>
        spec.tests.map((test) => ({ ...test, title: spec.title }))
    ),
    ...(suite.suites ?? []).flatMap(testsOf),
];

// Playwright attaches an `-actual.png` only when it drew the section: a difference, a
// missing reference or a capture that never settled. Any other failure compared nothing.
const classify = (test) => {
    if (PASSED.has(test.status)) {
        return SAME;
    }
    const drawn = test.results.some((result) =>
        result.attachments.some(({ name }) => name.endsWith("-actual.png"))
    );
    return drawn ? CHANGED : NOT_COMPARED;
};

/** Section by variant table, the changed section ids and why the run cannot be trusted. */
export function summarizeResults(report) {
    const rows = new Map();
    const changed = new Set();
    const problems = (report.errors ?? []).map(({ message }) => message);
    let compared = 0;

    for (const test of (report.suites ?? []).flatMap(testsOf)) {
        const outcome = classify(test);
        if (outcome === NOT_COMPARED) {
            problems.push(`${test.projectName}: ${test.title} not compared`);
        }
        if (!VARIANTS.includes(test.projectName)) {
            continue;
        }
        if (outcome !== NOT_COMPARED) {
            compared += 1;
        }
        if (outcome === CHANGED) {
            changed.add(test.title);
        }
        rows.set(test.title, {
            ...rows.get(test.title),
            [test.projectName]: outcome,
        });
    }

    if (compared === 0) {
        problems.push("Nothing was compared");
    }
    return { rows, changed: [...changed], compared, problems };
}

export function renderSummary({ rows, changed, compared, problems }) {
    return [
        "## Visual comparison",
        "",
        `${compared} captures compared, ${changed.length} sections changed.`,
        "",
        `| Section | ${VARIANTS.join(" | ")} |`,
        `| --- |${" --- |".repeat(VARIANTS.length)}`,
        ...[...rows].map(
            ([id, outcomes]) =>
                `| ${id} | ${VARIANTS.map((variant) => outcomes[variant] ?? "-").join(" | ")} |`
        ),
        ...(problems.length > 0
            ? ["", "### Problems", "", ...problems.map((text) => `- ${text}`)]
            : []),
        "",
    ].join("\n");
}

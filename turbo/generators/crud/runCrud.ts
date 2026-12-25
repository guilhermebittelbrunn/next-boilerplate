import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AnswersError, parseAnswers, type Resource } from "./answers";
import { LOCALES } from "./names";
import { promptAnswers } from "./prompts";
import { REGISTERED_FILES, registerResource } from "./registrations";
import { newFiles } from "./templates";
import { findNameConflicts } from "./usedNames";
import { writePlan } from "./writePlan";

function notice(resource: Resource, created: number): string {
    const { camel, kebabPlural } = resource.names;
    const missing = LOCALES.filter(
        (locale) => resource.missingLabels[locale].length > 0
    ).map(
        (locale) => `  ${locale}: ${resource.missingLabels[locale].join(", ")}`
    );

    return [
        `Created ${created} files and updated ${Object.keys(REGISTERED_FILES).length}.`,
        "",
        "Before deploying:",
        `  Publish the Firestore index for "${camel}". Until then GET /${kebabPlural} answers 503 PAGINATION_INDEX_MISSING.`,
        "    npx -y firebase-tools@latest deploy --only firestore:indexes --project <id>",
        "",
        ...(missing.length > 0
            ? [
                  "Missing translations (filled with the identifier):",
                  ...missing,
                  "",
              ]
            : []),
        "Next: pnpm turbo run lint typecheck test test:emulator",
    ].join("\n");
}

/** Generates the resource under `root` and returns the closing notice. */
export function generateCrud(root: string, resource: Resource): string {
    const files = newFiles(resource);
    const problems = findNameConflicts(
        root,
        resource,
        files.map((file) => file.path)
    );
    if (problems.length > 0) {
        throw new AnswersError(problems);
    }

    const updated = registerResource((path) => {
        if (!existsSync(join(root, path))) {
            throw new Error(`${path}: file not found. Nothing was written.`);
        }
        return readFileSync(join(root, path), "utf8");
    }, resource);

    writePlan(root, {
        created: new Map(files.map(({ path, content }) => [path, content])),
        updated,
    });

    return notice(resource, files.length);
}

/** A relative answers path starts at the repository root; without one, it asks. */
export async function runCrud(
    root: string,
    answersFile?: string
): Promise<string> {
    const resource = answersFile?.trim()
        ? parseAnswers(readFileSync(resolve(root, answersFile.trim()), "utf8"))
        : await promptAnswers();
    return generateCrud(root, resource);
}

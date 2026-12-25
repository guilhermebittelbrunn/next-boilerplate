import type { PlopTypes } from "@turbo/gen";
import { runCrud } from "./crud/runCrud";

async function runCrudAction(
    answers: { answersFile?: string },
    root: string
): Promise<string> {
    try {
        const notice = await runCrud(root, answers.answersFile);
        process.stdout.write(`\n${notice}\n`);
        return "Resource generated";
    } catch (error) {
        // `gen run` exits with 0 when an action throws, so the failure is set here.
        process.stderr.write(`\n${(error as Error).message}\n`);
        process.exit(1);
    }
}

export default function generator(plop: PlopTypes.NodePlopAPI): void {
    plop.setGenerator("init", {
        description: "Generate a new package for the Monorepo",
        prompts: [
            {
                type: "input",
                name: "name",
                message:
                    "What is the name of the package? (You can skip the `@repo/` prefix)",
            },
        ],
        actions: [
            (answers) => {
                if (
                    "name" in answers &&
                    typeof answers.name === "string" &&
                    answers.name.startsWith("@repo/")
                ) {
                    answers.name = answers.name.replace("@repo/", "");
                }
                return "Config sanitized";
            },
            {
                type: "add",
                path: "packages/{{ name }}/package.json",
                templateFile: "templates/package.json.hbs",
            },
            {
                type: "add",
                path: "packages/{{ name }}/tsconfig.json",
                templateFile: "templates/tsconfig.json.hbs",
            },
        ],
    });
    plop.setGenerator("crud", {
        description: "Generate a full organization-scoped CRUD",
        prompts: [
            {
                type: "input",
                name: "answersFile",
                message: "Answers file (leave empty to answer here):",
            },
        ],
        actions: [(answers) => runCrudAction(answers, plop.getDestBasePath())],
    });
}

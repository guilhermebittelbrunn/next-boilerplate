import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REGISTERED_FILES } from "../crud/registrations";

export const REPO_ROOT = join(__dirname, "..", "..", "..");

const READ_ONLY = [
    "packages/sdk/src/client/base.ts",
    "packages/sdk/src/types",
    "apps/api/app/(routes)",
    "apps/web/app/[locale]",
    "apps/api/(shared)/repositories",
    "apps/api/(shared)/lib/account-erasure.ts",
    "packages/internationalization/translations/apps/app/pages/common/account.ts",
];

/** A temporary tree with only what the generator reads, copied from the real files. */
export function repoCopy(): string {
    const root = mkdtempSync(join(tmpdir(), "crud-generator-"));
    for (const path of [...READ_ONLY, ...Object.values(REGISTERED_FILES)]) {
        cpSync(join(REPO_ROOT, path), join(root, path), { recursive: true });
    }
    return root;
}

export const readFrom = (root: string) => (path: string) =>
    readFileSync(join(root, path), "utf8");

export const writeTo = (root: string, files: Map<string, string>) => {
    for (const [path, content] of files) {
        writeFileSync(join(root, path), content);
    }
};

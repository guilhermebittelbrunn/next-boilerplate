import { createHash } from "node:crypto";
import {
    chmodSync,
    existsSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseAnswers } from "../crud/answers";
import { REGISTERED_FILES } from "../crud/registrations";
import { generateCrud } from "../crud/runCrud";
import { newFiles } from "../crud/templates";
import { unusedFixture } from "./fixture";
import { repoCopy } from "./repoCopy";

const LEAKS = /entit|photo|genre|birthdate|credit|plangate|planlimit|unscoped/i;
const READ_ONLY_MODE = 0o444;
// Each generation starts one Biome process per file, which is slow while the other test tasks run.
const GENERATION_TIMEOUT_MS = 120_000;
const product = parseAnswers(unusedFixture("product"));
const roots: string[] = [];

const copy = () => {
    const root = repoCopy();
    roots.push(root);
    return root;
};

const snapshot = (root: string) =>
    readdirSync(root, { recursive: true })
        .map(String)
        .sort()
        .map((path) => {
            const full = join(root, path);
            return statSync(full).isDirectory()
                ? path
                : `${path} ${createHash("sha1").update(readFileSync(full)).digest("hex")}`;
        });

afterEach(() => {
    for (const root of roots.splice(0)) {
        rmSync(root, { recursive: true, force: true });
    }
});

describe("generateCrud", { timeout: GENERATION_TIMEOUT_MS }, () => {
    it("writes the new files and ends with the index warning", () => {
        const root = copy();

        const notice = generateCrud(root, product);

        for (const { path } of newFiles(product)) {
            expect(existsSync(join(root, path)), path).toBe(true);
        }
        expect(notice).toContain("Created 28 files and updated 14.");
        expect(notice).toContain("PAGINATION_INDEX_MISSING");
        expect(notice).not.toContain("Missing translations");
    });

    it("lists the labels that were not given", () => {
        const answers = JSON.parse(unusedFixture("product"));
        answers.labels.es = undefined;

        const notice = generateCrud(
            copy(),
            parseAnswers(JSON.stringify(answers))
        );

        expect(notice).toContain("es: labels.singular, labels.plural");
    });

    it("leaves no trace of the example resource in the new files", () => {
        for (const { path, content } of newFiles(product)) {
            expect(`${path}\n${content}`).not.toMatch(LEAKS);
        }
    });

    it("refuses a second run without touching any file", () => {
        const root = copy();
        generateCrud(root, product);
        const before = snapshot(root);

        expect(() => generateCrud(root, product)).toThrow("already");
        expect(snapshot(root)).toEqual(before);
    });

    it("names the file and symbol of a missing anchor and writes nothing", () => {
        const root = copy();
        const path = join(root, REGISTERED_FILES.queryKeys);
        writeFileSync(
            path,
            readFileSync(path, "utf8").replaceAll("queryKeys", "renamedKeys")
        );
        const before = snapshot(root);

        expect(() => generateCrud(root, product)).toThrow(
            `${REGISTERED_FILES.queryKeys}: queryKeys not found. Nothing was written.`
        );
        expect(snapshot(root)).toEqual(before);
    });

    it("restores everything when a write fails halfway", () => {
        const root = copy();
        const readOnly = join(root, REGISTERED_FILES.panelTitles);
        chmodSync(readOnly, READ_ONLY_MODE);
        const before = snapshot(root);

        expect(() => generateCrud(root, product)).toThrow("EACCES");
        expect(snapshot(root)).toEqual(before);
    });
});

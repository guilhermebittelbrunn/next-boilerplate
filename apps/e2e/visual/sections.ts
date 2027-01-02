import { readFileSync } from "node:fs";
import path from "node:path";
import { APPS_ROOT } from "../support/paths";

const PLAYGROUND_PAGE = path.join(
    APPS_ROOT,
    "app/app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx"
);

const SECTION_TAG = /<PlaygroundSection\s/g;
const SECTION_ID = /<PlaygroundSection\s[\s\S]*?\bid="([\w-]+)"/g;

// The count check catches a section whose id is computed or repeated, which would
// otherwise drop out of the comparison without a trace.
export const parseSectionIds = (source: string) => {
    const ids = [...source.matchAll(SECTION_ID)].map(([, id]) => id);
    const tags = source.match(SECTION_TAG)?.length ?? 0;
    const unique = new Set(ids).size;
    if (ids.length === 0 || unique !== tags) {
        throw new Error(
            `Expected one unique literal id per PlaygroundSection: ${tags} sections, ${unique} ids.`
        );
    }
    return ids;
};

export const readSectionIds = () =>
    parseSectionIds(readFileSync(PLAYGROUND_PAGE, "utf8"));

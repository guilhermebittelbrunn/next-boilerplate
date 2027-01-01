import { describe, expect, it } from "vitest";
import { parseSectionIds } from "../visual/sections";

const section = (props: string) => `<PlaygroundSection\n    ${props}\n>`;

describe("parseSectionIds", () => {
    it("reads the id of every section, whatever comes before it", () => {
        const source = [
            section('description={copy.tokens}\n    id="tokens"'),
            section('id="ds-button"\n    title="Button"'),
        ].join("\n");

        expect(parseSectionIds(source)).toEqual(["tokens", "ds-button"]);
    });

    it.each([
        [
            "a repeated id",
            [section('id="tokens"'), section('id="tokens"')].join("\n"),
        ],
        [
            "a section without a literal id",
            [section('id="tokens"'), section("id={sectionId}")].join("\n"),
        ],
        ["a page without sections", "<div />"],
    ])("refuses %s", (_case, source) => {
        expect(() => parseSectionIds(source)).toThrow(
            "one unique literal id per PlaygroundSection"
        );
    });
});

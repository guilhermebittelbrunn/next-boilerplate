import { describe, expect, it } from "vitest";
import { buildCsv } from "@/shared/lib/buildCsv";

const BOM = "\uFEFF";
const STARTS_AS_TEXT = /^"?'/;

describe("buildCsv", () => {
    it("starts with the byte order mark and ends every row with CRLF", () => {
        expect(buildCsv(["a", "b"], [["1", "2"]])).toBe(`${BOM}a,b\r\n1,2\r\n`);
    });

    it("quotes cells with a comma, a quote or a line break", () => {
        const csv = buildCsv(["v"], [["a,b"], ['say "hi"'], ["line\nbreak"]]);

        expect(csv).toContain('"a,b"');
        expect(csv).toContain('"say ""hi"""');
        expect(csv).toContain('"line\nbreak"');
    });

    it.each(["=1+1", "+qa@example.com", "-qa@example.com", "@SUM(A1)", "\tx"])(
        "turns %j into plain text so a spreadsheet does not run it",
        (cell) => {
            const csv = buildCsv(["v"], [[cell]]);

            expect(csv.split("\r\n")[1]).toMatch(STARTS_AS_TEXT);
        }
    );

    it("leaves an ordinary email untouched", () => {
        expect(buildCsv(["v"], [["qa-waitlist@example.com"]])).toContain(
            "\r\nqa-waitlist@example.com\r\n"
        );
    });
});

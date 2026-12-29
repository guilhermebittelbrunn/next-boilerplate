import { describe, expect, it } from "vitest";
import { buildCsv, csvDelimiterFor } from "@/shared/lib/buildCsv";
import { parseCsv } from "@/shared/lib/parseCsv";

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

    it("uses the given delimiter and quotes the cells that contain it", () => {
        expect(buildCsv(["a", "b"], [["x;y", "1,5"]], ";")).toBe(
            `${BOM}a;b\r\n"x;y";"1,5"\r\n`
        );
    });

    it("separates with a semicolon outside English", () => {
        expect([
            csvDelimiterFor("pt-br"),
            csvDelimiterFor("es"),
            csvDelimiterFor("en"),
        ]).toEqual([";", ";", ","]);
    });

    it.each([";", ","] as const)(
        "gives back every value through the reader with %j",
        (delimiter) => {
            const values = [
                "=1",
                "'=1",
                "''=1",
                "'oi",
                "-5",
                "+55",
                "@a",
                "\tx",
                'say "hi"',
                "a;b,c",
                "line\r\nbreak",
                "ação",
            ];

            const parsed = parseCsv(
                buildCsv(
                    ["k", "v"],
                    values.map((value) => ["k", value]),
                    delimiter
                )
            );

            expect(parsed.ok && parsed.rows.map((row) => row.cells[1])).toEqual(
                values
            );
        }
    );
});

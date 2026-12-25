/** biome-ignore-all lint/style/noMagicNumbers: the fixtures are positions and sizes, read next to the input that produces them */
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv } from "@/shared/lib/parseCsv";

const UNCLOSED_ON_ROW = 3;

const read = (text: string) => {
    const parsed = parseCsv(text);
    if (!parsed.ok) {
        throw new Error(parsed.reason);
    }
    return parsed;
};

describe("decodeCsv", () => {
    it("reads UTF-8 and drops the byte order mark", () => {
        const bytes = new TextEncoder().encode("\uFEFFç");

        expect(decodeCsv(bytes)).toBe("ç");
    });

    it("falls back to Windows-1252", () => {
        // "ação" as one byte per character, which is not valid UTF-8.
        const bytes = Uint8Array.from("ação", (char) => char.charCodeAt(0));

        expect(decodeCsv(bytes)).toBe("ação");
    });
});

describe("parseCsv", () => {
    it.each([
        ["a;b\n1;2", ";"],
        ["a,b\r\n1,2\r\n", ","],
        ['"a;x",b,c\r1,2,3', ","],
        ["a\n1", ";"],
    ])("detects the delimiter of %j", (text, delimiter) => {
        expect(read(text).delimiter).toBe(delimiter);
    });

    it("keeps separators, quotes and line breaks inside quotes", () => {
        const parsed = read('a;b\n"x;y";"say ""hi""\nbye"\nc"d;');

        expect(parsed.rows.map((row) => row.cells)).toEqual([
            ["x;y", 'say "hi"\nbye'],
            ['c"d', ""],
        ]);
    });

    it("numbers rows as a spreadsheet does, counting blank rows and not inner breaks", () => {
        const parsed = read('a;b\n"1\n2";x\n\n;\n3;y\n');

        expect(parsed.rows.map((row) => row.line)).toEqual([2, 5]);
    });

    it("keeps the cells past the header", () => {
        expect(read("a;b\n1;2;3").rows[0]?.cells).toEqual(["1", "2", "3"]);
    });

    it("says on which row an unclosed quote opened", () => {
        expect(parseCsv('a;b\n1;2\n3;"4\n5;6')).toEqual({
            ok: false,
            reason: "unclosed-quote",
            line: UNCLOSED_ON_ROW,
        });
    });

    it.each(["", "a;b", "a;b\n;\n"])(
        "finds nothing to import in %j",
        (text) => {
            expect(parseCsv(text)).toEqual({ ok: false, reason: "empty" });
        }
    );

    it("refuses a binary file", () => {
        expect(parseCsv("PK\u0003\u0004\0\0")).toEqual({
            ok: false,
            reason: "not-text",
        });
    });
});

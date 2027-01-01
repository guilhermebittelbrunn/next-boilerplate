import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://app.example.com";
const CHUNK = `${ORIGIN}/_next/static/chunks/a.js`;
const OTHER_LINE = 9;

let claim: typeof import("../utils/helpers/clientErrorReport").claimClientErrorReport;

function errorWithStack(stack: string, message = "boom"): Error {
    const error = new TypeError(message);
    error.stack = stack;
    return error;
}

const chromeError = (line = 1) =>
    errorWithStack(
        `TypeError: boom\n    at Page (${CHUNK}?dpl=abc:${line}:200)\n    at ${CHUNK}:2:3`
    );

const visit = (pathname: string) =>
    vi.stubGlobal("window", { location: { pathname, search: "?token=x" } });

beforeEach(async () => {
    vi.resetModules();
    visit("/pt-br/entities");
    claim = (await import("../utils/helpers/clientErrorReport"))
        .claimClientErrorReport;
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("claimClientErrorReport", () => {
    it("sends the pathname, the type and the frames without their query, oldest first", () => {
        expect(claim(chromeError())).toEqual({
            page: "/pt-br/entities",
            type: "TypeError",
            frames: [
                { filename: CHUNK, lineno: 2, colno: 3, in_app: true },
                {
                    function: "Page",
                    filename: CHUNK,
                    lineno: 1,
                    colno: 200,
                    in_app: true,
                },
            ],
        });
    });

    it.each([
        [
            "Firefox",
            `render@${CHUNK}:1:2\n@${CHUNK}:3:4\nasync*run@${CHUNK}:5:6\n`,
            [undefined, "render"],
        ],
        [
            "Safari",
            `render@${CHUNK}:1:2\n[native code]\nglobal code@${CHUNK}:3:4`,
            ["global code", "render"],
        ],
    ])("reads the frames of a %s stack", (_engine, stack, names) => {
        const frames = claim(errorWithStack(stack))?.frames ?? [];

        expect(frames.map((frame) => frame.function).slice(-2)).toEqual(names);
        expect(frames.every((frame) => frame.filename === CHUNK)).toBe(true);
    });

    it.each([
        ["with readable frames", `    at Page (${CHUNK}:1:2)`],
        ["with no frame at all", ""],
    ])(
        "never reads a message line as a frame on a V8 stack %s",
        (_label, frameLines) => {
            const message = "failed\njoao@https://x.com/y:1:2";
            const report = claim(
                errorWithStack(`TypeError: ${message}\n${frameLines}`, message)
            );

            expect(JSON.stringify(report)).not.toContain("joao");
        }
    );

    it("sends no frames, without throwing, when the stack is not text", () => {
        const error = Object.assign(new TypeError("boom"), { stack: 42 });

        expect(claim(error)?.frames).toEqual([]);
    });

    it("skips an error the server already reported", () => {
        const error = Object.assign(chromeError(), { digest: "123" });

        expect(claim(error)).toBeNull();
    });

    it("claims a failure once, even as a new error object", () => {
        expect(claim(chromeError())).not.toBeNull();
        expect(claim(chromeError())).toBeNull();
    });

    it("claims again on another page or another frame", () => {
        claim(chromeError());

        expect(claim(chromeError(OTHER_LINE))).not.toBeNull();
        visit("/pt-br/account");
        expect(claim(chromeError())).not.toBeNull();
    });

    it("reports a thrown value that is not an error", () => {
        expect(claim("boom")).toEqual({
            page: "/pt-br/entities",
            type: "NonError",
            frames: [],
        });
    });
});

import { describe, expect, it } from "vitest";
import {
    attachmentDisposition,
    sanitizeAttachmentName,
} from "@/(shared)/lib/attachment-name";

const NAME_MAX = 255;
const CLIPS_PAST_THE_LIMIT = 200;
const NOT_RFC_5987_RE = /['()*" ]/;
const RIGHT_TO_LEFT_OVERRIDE = "\u202e";

const pdfName = (raw: string) => sanitizeAttachmentName(raw, "application/pdf");

describe("sanitizeAttachmentName", () => {
    it.each([
        ["contrato.pdf", "contrato.pdf"],
        ["../../etc/passwd.pdf", ".._.._etc_passwd.pdf"],
        ["a\\b.PDF", "a_b.PDF"],
        ["line\r\nbreak.pdf", "linebreak.pdf"],
        [`gpj${RIGHT_TO_LEFT_OVERRIDE}fdp.pdf`, "gpjfdp.pdf"],
        ["contrato.exe", "contrato.exe.pdf"],
        ["  relatório 📎 (final).pdf ", "relatório 📎 (final).pdf"],
    ])("turns %j into %j", (raw, expected) => {
        expect(pdfName(raw)).toBe(expected);
    });

    it("accepts either extension of a type that has two", () => {
        expect(sanitizeAttachmentName("a.jpeg", "image/jpeg")).toBe("a.jpeg");
        expect(sanitizeAttachmentName("a.png", "image/jpeg")).toBe("a.png.jpg");
    });

    it("answers null when nothing readable is left", () => {
        expect(pdfName("\r\n\t ")).toBeNull();
    });

    it("cuts to the limit, keeping the extension and whole characters", () => {
        const name = pdfName(
            `${"📎".repeat(CLIPS_PAST_THE_LIMIT)}.pdf`
        ) as string;

        expect(name.length).toBeLessThanOrEqual(NAME_MAX);
        expect(name.endsWith("📎.pdf")).toBe(true);
        expect(() => encodeURIComponent(name)).not.toThrow();
    });

    it("drops a lone surrogate, which could not be encoded", () => {
        expect(pdfName("a\ud800b.pdf")).toBe("ab.pdf");
    });
});

describe("attachmentDisposition", () => {
    const name = `relatório "final" (v2)*.pdf`;
    const header = attachmentDisposition(name);

    it("downloads instead of opening, with an ASCII fallback", () => {
        expect(header).toContain(
            'attachment; filename="relat_rio _final_ (v2)*.pdf"'
        );
    });

    it("carries the original name, encoded per RFC 5987", () => {
        const encoded = header.split("filename*=UTF-8''")[1] as string;

        expect(encoded).not.toMatch(NOT_RFC_5987_RE);
        expect(decodeURIComponent(encoded)).toBe(name);
    });
});

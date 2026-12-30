import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLegalDetails } from "../legal-details";

const VARIABLES = [
    "NEXT_PUBLIC_COMPANY_LEGAL_NAME",
    "NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE",
    "NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER",
    "NEXT_PUBLIC_COMPANY_ADDRESS",
    "NEXT_PUBLIC_DPO_NAME",
    "NEXT_PUBLIC_DPO_CONTACT",
    "NEXT_PUBLIC_PRIVACY_UPDATED_AT",
    "NEXT_PUBLIC_TERMS_UPDATED_AT",
] as const;

const EMPTY = {
    company: null,
    dpo: null,
    privacyUpdatedAt: null,
    termsUpdatedAt: null,
};

function stubAll(value: string | undefined) {
    for (const name of VARIABLES) {
        vi.stubEnv(name, value);
    }
}

// The Vercel build runs the tests with the project's variables loaded.
beforeEach(() => stubAll(undefined));
afterEach(() => vi.unstubAllEnvs());

describe("getLegalDetails", () => {
    it.each([undefined, "", "   "])("treats %o as not configured", (value) => {
        stubAll(value);

        expect(getLegalDetails()).toEqual(EMPTY);
    });

    it("keeps a document number without a type", () => {
        vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER", " 00.000/0001-00 ");

        expect(getLegalDetails().company).toEqual({
            legalName: null,
            document: { type: null, number: "00.000/0001-00" },
            address: null,
        });
    });

    it("does not open the company on a document type alone", () => {
        vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE", "CNPJ");

        expect(getLegalDetails().company).toBeNull();
    });

    it("needs the officer's name, not the contact", () => {
        vi.stubEnv("NEXT_PUBLIC_DPO_CONTACT", "dpo@example.com");
        expect(getLegalDetails().dpo).toBeNull();

        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        vi.stubEnv("NEXT_PUBLIC_DPO_CONTACT", "");
        expect(getLegalDetails().dpo).toEqual({
            name: "Jane Roe",
            contact: null,
        });
    });

    it.each([
        ["dpo@example.com", "mailto:dpo@example.com"],
        ["https://example.com/dpo", "https://example.com/dpo"],
        ["https://example.com/@dpo.team", "https://example.com/@dpo.team"],
        ["+55 11 99999-0000", null],
        ["javascript:alert(1)", null],
        ["http://example.com", null],
        ["http://example.com/@dpo.team", null],
        ["mailto:dpo@example.com", null],
        ["example.com/@dpo.team", null],
        ["dpo@example.com?bcc=other@example.com", null],
    ])("links the contact %s as %s", (contact, href) => {
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        vi.stubEnv("NEXT_PUBLIC_DPO_CONTACT", contact);

        expect(getLegalDetails().dpo?.contact).toEqual({
            label: contact,
            href,
        });
    });

    it.each([
        ["2024-02-29", "2024-02-29"],
        ["2026-02-30", null],
        ["2026-13-01", null],
        ["01/03/2026", null],
    ])("reads the date %s as %s", (value, expected) => {
        vi.stubEnv("NEXT_PUBLIC_PRIVACY_UPDATED_AT", value);
        vi.stubEnv("NEXT_PUBLIC_TERMS_UPDATED_AT", value);

        expect(getLegalDetails()).toMatchObject({
            privacyUpdatedAt: expected,
            termsUpdatedAt: expected,
        });
    });
});

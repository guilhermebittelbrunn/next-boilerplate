import { describe, expect, it } from "vitest";
import {
    buildConfirmEmailPath,
    maskEmail,
    resolveConfirmEmailDestination,
} from "@/shared/lib/emailVerification";

describe("resolveConfirmEmailDestination", () => {
    it("keeps a same-origin destination", () => {
        expect(resolveConfirmEmailDestination("/pt-br/entities", "pt-br")).toBe(
            "/pt-br/entities"
        );
    });

    it.each([
        "https://evil.example.com/pt-br",
        "//evil.example.com",
        "javascript:alert(1)",
    ])("refuses the open redirect %s", (raw) => {
        expect(resolveConfirmEmailDestination(raw, "en")).toBe("/en");
    });

    it.each([
        "/es/confirm-email",
        "/es/confirm-email?redirect=%2Fes",
        "/confirm-email",
    ])("never points back at the confirm screen (%s)", (raw) => {
        expect(resolveConfirmEmailDestination(raw, "es")).toBe("/es");
    });

    it("falls back to the locale home without a destination", () => {
        expect(resolveConfirmEmailDestination(null, "pt-br")).toBe("/pt-br");
    });
});

describe("buildConfirmEmailPath", () => {
    it("carries the deep link the visitor was opening, query included", () => {
        expect(buildConfirmEmailPath("pt-br", "/pt-br/invite?token=abc")).toBe(
            "/pt-br/confirm-email?redirect=%2Fpt-br%2Finvite%3Ftoken%3Dabc"
        );
    });

    it("omits the destination when it is the home", () => {
        expect(buildConfirmEmailPath("en", "/en")).toBe("/en/confirm-email");
        expect(buildConfirmEmailPath("en", null)).toBe("/en/confirm-email");
    });
});

describe("maskEmail", () => {
    it.each([
        ["jane.smith@example.com", "j•••h@example.com"],
        ["ab@example.com", "a•••@example.com"],
        ["a@example.com", "a•••@example.com"],
        ["qa-signup-code@sub.example.com.br", "q•••e@sub.example.com.br"],
    ])("masks %s as %s, keeping the domain", (email, masked) => {
        expect(maskEmail(email)).toBe(masked);
    });

    it("hands back a value without a local part unchanged", () => {
        expect(maskEmail("@example.com")).toBe("@example.com");
        expect(maskEmail("not-an-address")).toBe("not-an-address");
    });
});

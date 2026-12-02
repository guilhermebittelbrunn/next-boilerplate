import { describe, expect, it } from "vitest";
import {
    LAST_SIGN_IN_METHOD_COOKIE,
    parseLastSignInMethod,
} from "../last-sign-in-method";

describe("parseLastSignInMethod", () => {
    it.each([
        "password",
        "emailLink",
        "google.com",
        "github.com",
        "microsoft.com",
    ])("accepts %s", (method) => {
        expect(parseLastSignInMethod(method)).toBe(method);
    });

    it.each([
        ["empty string", ""],
        ["undefined", undefined],
        ["null", null],
        ["unknown value", "xyz"],
        ["different casing", "Password"],
        ["provider with different casing", "GitHub.com"],
    ])("returns null for %s", (_label, raw) => {
        expect(parseLastSignInMethod(raw)).toBeNull();
    });

    it("uses a cookie name that carries no personal data", () => {
        expect(LAST_SIGN_IN_METHOD_COOKIE).toBe("bp:last-sign-in-method");
    });
});

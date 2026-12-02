import {
    LAST_SIGN_IN_METHOD_COOKIE,
    rememberLastSignInMethod,
} from "@repo/auth/last-sign-in-method";
import { getCookie, removeCookie } from "@repo/shared/utils/helpers/cookies";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
    removeCookie(LAST_SIGN_IN_METHOD_COOKIE);
});

describe("rememberLastSignInMethod", () => {
    it("grava o método no cookie bp:last-sign-in-method", () => {
        rememberLastSignInMethod("github.com");

        expect(getCookie("bp:last-sign-in-method")).toBe("github.com");
    });

    it("um login novo sobrescreve o método anterior", () => {
        rememberLastSignInMethod("password");
        rememberLastSignInMethod("emailLink");

        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("emailLink");
        expect(document.cookie.split(LAST_SIGN_IN_METHOD_COOKIE)).toHaveLength(
            2
        );
    });
});

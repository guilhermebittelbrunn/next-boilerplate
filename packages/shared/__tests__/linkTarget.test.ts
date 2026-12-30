import { describe, expect, it } from "vitest";
import {
    LINK_TARGET_MAX_LENGTH,
    parseLinkTarget,
} from "../utils/helpers/linkTarget";

describe("parseLinkTarget", () => {
    it.each(["/account", "/account?tab=x#y", "/en/account", "/"])(
        "accepts the internal path %j",
        (href) => {
            expect(parseLinkTarget(href)).toEqual({ kind: "internal", href });
        }
    );

    it("accepts an https address as external", () => {
        const href = "https://exemplo.com/status";

        expect(parseLinkTarget(href)).toEqual({ kind: "external", href });
    });

    it.each([
        "",
        "account",
        "http://exemplo.com",
        "javascript:alert(1)",
        "data:text/html,x",
        "mailto:a@exemplo.com",
        "//host",
        "/\\host",
        "/x/..//host",
        "/x/%2e%2e//host",
        "/\t/host",
        "/a\nb",
        "https://usuario:senha@host",
        "https://",
        "https://exemplo.com/a b",
    ])("refuses %j", (value) => {
        expect(parseLinkTarget(value)).toBeNull();
    });

    it("refuses a value above the length limit", () => {
        const href = `/${"a".repeat(LINK_TARGET_MAX_LENGTH)}`;

        expect(parseLinkTarget(href)).toBeNull();
    });
});

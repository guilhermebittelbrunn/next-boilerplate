import { afterEach, describe, expect, it, vi } from "vitest";
import {
    parseSignupOrigin,
    resolveSignupOrigin,
    SIGNUP_ORIGIN_MAX_LENGTH,
    signupOriginQuery,
} from "../utils/helpers/signupOrigin";

const resolve = (search: string, referrer = "", ownHosts: string[] = []) =>
    resolveSignupOrigin({ search, referrer, ownHosts });

describe("parseSignupOrigin", () => {
    it("lowercases, trims and collapses spaces", () => {
        expect(parseSignupOrigin({ source: "  News   Letter " })).toEqual({
            source: "news letter",
        });
    });

    it("removes control and direction characters", () => {
        expect(parseSignupOrigin({ source: "a\u0000b\u202Ec" })).toEqual({
            source: "abc",
        });
    });

    it("cuts at the limit without splitting an emoji", () => {
        const exact = "a".repeat(SIGNUP_ORIGIN_MAX_LENGTH);
        expect(parseSignupOrigin({ source: exact })?.source).toBe(exact);
        expect(parseSignupOrigin({ source: `${exact}b` })?.source).toBe(exact);
        const withEmoji = `${"a".repeat(SIGNUP_ORIGIN_MAX_LENGTH - 1)}😀z`;
        expect(parseSignupOrigin({ source: withEmoji })?.source).toBe(
            withEmoji.slice(0, -1)
        );
    });

    it.each([
        undefined,
        null,
        1,
        "x",
        [],
        {},
        { source: "   " },
        { source: 3 },
        { referrer: "localhost" },
        { referrer: "https://a.com/x" },
    ])("answers nothing for %j", (value) => {
        expect(parseSignupOrigin(value)).toBeUndefined();
    });

    it("drops the referrer when there is a campaign parameter", () => {
        expect(
            parseSignupOrigin({ medium: "email", referrer: "a.com" })
        ).toEqual({ medium: "email" });
    });
});

describe("resolveSignupOrigin", () => {
    it("reads the UTM parameters over the referrer", () => {
        expect(
            resolve(
                "?utm_source=Newsletter&utm_medium=email&utm_campaign=Launch",
                "https://blog.example.com/"
            )
        ).toEqual({
            source: "newsletter",
            medium: "email",
            campaign: "launch",
        });
    });

    it("keeps only the host of the referrer", () => {
        expect(resolve("", "https://www.Blog.Example.com/post?id=1")).toEqual({
            referrer: "blog.example.com",
        });
    });

    it("prefers the domain carried in the URL", () => {
        expect(
            resolve("?referrer_domain=a.com", "https://landing.example.com", [
                "landing.example.com",
            ])
        ).toEqual({ referrer: "a.com" });
    });

    it.each([
        "https://app.example.com/x",
        "https://www.example.com/",
        "http://localhost:3001/",
        "android-app://com.example.app",
        "not a url",
        "",
    ])("ignores the referrer %s", (referrer) => {
        expect(
            resolve("", referrer, [
                "app.example.com",
                "https://example.com/pt-br",
            ])
        ).toBeUndefined();
    });

    it("writes back a query that reads as the same origin", () => {
        const origin = { source: "ads & co", campaign: "launch" };
        expect(resolve(`?${signupOriginQuery(origin)}`)).toEqual(origin);
        expect(signupOriginQuery(undefined)).toBe("");
    });
});

describe("readSignupOrigin", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.resetModules();
    });

    it("keeps the origin of the first page after the URL changes", async () => {
        const location = { search: "?utm_source=first" };
        vi.stubGlobal("window", { location });
        vi.stubGlobal("document", { referrer: "" });
        vi.resetModules();
        const { readSignupOrigin } = await import(
            "../utils/helpers/signupOrigin"
        );
        location.search = "";

        expect(readSignupOrigin([])).toEqual({ source: "first" });
    });
});

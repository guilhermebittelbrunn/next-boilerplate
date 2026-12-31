import { describe, expect, it } from "vitest";
import { toCspViolation } from "@/(shared)/lib/csp-violation";
import { parseCspReports } from "@/(shared)/validation/csp-report.schema";

const ORIGIN = "https://example.com";
const BLOCKED = "https://img.example.net";
const BATCH_CEILING = 100;

const report = (
    overrides: Partial<Parameters<typeof toCspViolation>[0]> = {}
) => ({
    page: `${ORIGIN}/pt-br`,
    directive: "img-src",
    blocked: `${BLOCKED}/a.png`,
    source: "",
    disposition: "report",
    ...overrides,
});

const normalize = (overrides?: Parameters<typeof report>[0]) =>
    toCspViolation(report(overrides), [ORIGIN]);

describe("page of a violation", () => {
    it.each([
        "/pt-br/invite?token=secret",
        "/pt-br/email-preferences/unsubscribe?token=secret",
        "/pt-br/waitlist/leave?token=secret",
        "/pt-br/reset-password?oobCode=secret",
        "/pt-br/verify-email?oobCode=secret#x",
        "/pt-br/sign-in/email-link?oobCode=secret",
    ])("drops the query of %s", (path) => {
        const page = `https://user:pw@example.com${path}`;

        expect(normalize({ page })?.pageOrigin).toBe(ORIGIN);
        expect(normalize({ page })?.pagePath).toBe(path.split("?")[0]);
    });

    it.each([
        ["/en/entities/edit/Ab3kLmN0pQrStUvWxYz1", "/en/entities/edit/*"],
        [
            "/admin/users/edit/9b2f6c1e-1d3a-4f7b-9c55-0a1b2c3d4e5f",
            "/admin/users/edit/*",
        ],
        ["/x/0123456789abcdef0123456789abcdef", "/x/*"],
        ["/x/ana@example.com/5511999998888", "/x/*/*"],
        [
            "/pt-br/blog/como-criar-mvp-em-2026",
            "/pt-br/blog/como-criar-mvp-em-2026",
        ],
    ])("masks %s as %s", (path, expected) => {
        expect(normalize({ page: `${ORIGIN}${path}` })?.pagePath).toBe(
            expected
        );
    });

    it.each(["https://other.example.org/pt-br", "about:blank", "nonsense", ""])(
        "discards a report from %j",
        (page) => {
            expect(normalize({ page })).toBeNull();
        }
    );
});

describe("blocked value", () => {
    it.each([
        [
            "https://u:p@cdn.example.net:8443/a?tok=1",
            "https://cdn.example.net:8443",
        ],
        ["wss://live.example.net/socket?t=1", "wss://live.example.net"],
        ["data:image/png;base64,AAAA", "data"],
        ["blob:https://example.com/uuid", "blob"],
        ["inline", "inline"],
        ["eval", "eval"],
        ["", "other"],
        ["something else entirely", "other"],
    ])("logs %j as %j", (blocked, expected) => {
        expect(normalize({ blocked })?.blocked).toBe(expected);
    });
});

describe("noise", () => {
    it.each([
        "chrome-extension://abc/x.js",
        "chrome-extension",
        "moz-extension",
        "safari-extension://abc",
        "safari-web-extension://abc",
        "webkit-masked-url://hidden/",
    ])("discards %s, blocked or as the source", (value) => {
        expect(normalize({ blocked: value })).toBeNull();
        expect(normalize({ source: value })).toBeNull();
    });

    it("discards a directive that does not exist", () => {
        expect(normalize({ directive: "forged-src" })).toBeNull();
    });

    it.each([
        ["enforce", "enforce"],
        ["report", "report"],
        ["reporting", "report"],
        ["", "report"],
    ])("reads the disposition %j as %s", (disposition, expected) => {
        expect(normalize({ disposition })?.disposition).toBe(expected);
    });
});

describe("report formats", () => {
    it("falls back to the historical directive name", () => {
        const parsed = parseCspReports({
            "csp-report": {
                "document-uri": ORIGIN,
                "violated-directive": "img-src https:",
            },
        });

        expect(parsed?.[0]?.directive).toBe("img-src");
    });

    it("reads at most 100 items of a batch", () => {
        const item = {
            type: "csp-violation",
            body: { documentURL: ORIGIN, blockedURL: null },
        };

        expect(
            parseCspReports(new Array(BATCH_CEILING + 1).fill(item))
        ).toHaveLength(BATCH_CEILING);
    });
});

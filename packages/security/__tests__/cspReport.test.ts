import { describe, expect, it } from "vitest";
import { cspReportUrl } from "../csp-report";

describe("report destination URL", () => {
    it.each([
        ["https://api.example.com", "https://api.example.com/csp-reports"],
        [
            "  https://api.example.com//  ",
            "https://api.example.com/csp-reports",
        ],
        ["http://localhost:3002/", "http://localhost:3002/csp-reports"],
    ])("builds it from %j", (apiUrl, expected) => {
        expect(cspReportUrl(apiUrl)).toBe(expected);
    });

    it.each([
        undefined,
        "",
        "   ",
        "api.example.com",
        "https://api.example.com;sandbox",
        "https://a.com,https://b.com",
        'https://api.example.com"',
        "https://user:pw@api.example.com",
    ])("announces none for %j", (apiUrl) => {
        expect(cspReportUrl(apiUrl)).toBeUndefined();
    });
});

import { describe, expect, it } from "vitest";
import { feedbackPageFrom } from "@/shared/lib/feedbackPage";

const PAGE_CEILING = 512;

describe("feedbackPageFrom", () => {
    it.each([
        ["/pt-br", "/"],
        ["/en/dashboard", "/dashboard"],
        ["/es/entities/edit/abc", "/entities/edit/abc"],
        ["/entities", "/entities"],
    ])("%s becomes %s", (pathname, expected) => {
        expect(feedbackPageFrom(pathname)).toBe(expected);
    });

    it("cuts at 512 characters", () => {
        expect(
            feedbackPageFrom(`/en/${"a".repeat(PAGE_CEILING * 2)}`)
        ).toHaveLength(PAGE_CEILING);
    });
});

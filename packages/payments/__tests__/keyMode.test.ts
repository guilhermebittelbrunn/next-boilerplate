import { describe, expect, it } from "vitest";
import { stripeKeyMode } from "../key-mode";

describe("stripeKeyMode", () => {
    it.each([
        ["sk_test_abc", "test"],
        ["rk_test_abc", "test"],
        ["sk_live_abc", "live"],
        ["rk_live_abc", "live"],
        [" sk_live_abc\n", "live"],
        ["sk_abc", null],
        ["pk_live_abc", null],
        ["", null],
        [undefined, null],
    ])("reads %j as %s", (key, mode) => {
        expect(stripeKeyMode(key)).toBe(mode);
    });
});

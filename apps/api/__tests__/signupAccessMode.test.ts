import { describe, expect, it } from "vitest";
import { readSignupAccessMode } from "@/(shared)/lib/signup-access-mode";

describe("readSignupAccessMode", () => {
    it.each([
        [undefined, "open"],
        ["", "open"],
        ["   ", "open"],
        ["open", "open"],
        [" Invite ", "invite"],
        ["CLOSED", "closed"],
    ])("reads %o as %s", (raw, mode) => {
        expect(readSignupAccessMode(raw)).toEqual({ mode, valid: true });
    });

    it.each(["invit", "true", "off"])(
        "closes sign-up on the unknown value %s",
        (raw) => {
            expect(readSignupAccessMode(raw)).toEqual({
                mode: "closed",
                valid: false,
            });
        }
    );
});

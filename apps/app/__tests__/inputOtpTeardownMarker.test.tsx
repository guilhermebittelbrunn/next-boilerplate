import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "@repo/design-system/components/ui/input-otp";
import { cleanup, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

class NoopObserver {
    observe() {
        return;
    }
    unobserve() {
        return;
    }
    disconnect() {
        return;
    }
}
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;

describe("input-otp teardown marker", () => {
    it("leaves the style the test setup waits on in <head> after unmounting", () => {
        render(
            <InputOTP maxLength={6} pushPasswordManagerStrategy="none">
                <InputOTPGroup>
                    <InputOTPSlot index={0} />
                </InputOTPGroup>
            </InputOTP>
        );

        cleanup();

        const style = document.getElementById("input-otp-style");
        expect(style).not.toBeNull();
        expect(style?.parentElement).toBe(document.head);
    });
});

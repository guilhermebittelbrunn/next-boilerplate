import { registerAllDictionaries } from "@repo/internationalization/testing/registerDictionaries";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

// With `globals` off, Testing Library finds no global `afterEach` to register its own
// cleanup, so without this every test file would have to remember to unmount.
afterEach(cleanup);

registerAllDictionaries("app");

// input-otp 1.4.2 re-reads the selection on 0/10/50 ms timers after every change and never
// cancels them; one firing after jsdom is torn down throws `window is not defined` from
// react-dom. Its injected <style> stays in <head> and marks the files that mounted it.
const INPUT_OTP_STYLE_ID = "input-otp-style";
const INPUT_OTP_SETTLE_MS = 100;

afterAll(async () => {
    const mountedInputOtp =
        typeof document !== "undefined" &&
        document.getElementById(INPUT_OTP_STYLE_ID) !== null;
    if (!mountedInputOtp) {
        return;
    }
    await new Promise((resolve) => setTimeout(resolve, INPUT_OTP_SETTLE_MS));
});

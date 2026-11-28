import { HookFormInputOTP } from "@repo/design-system/components/form/hookform";
import { Form } from "@repo/design-system/components/ui/form";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type UseFormReturn, useForm } from "react-hook-form";
import { afterEach, describe, expect, it } from "vitest";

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

const LABEL = "Confirmation code";
// The password manager badge tracking polls on timers that outlive the jsdom teardown.
const NO_BADGE_TIMERS = "none";
const LENGTH = 6;

type Values = { code: string };

let formApi: UseFormReturn<Values> | undefined;

function Harness() {
    const form = useForm<Values>({ defaultValues: { code: "" } });
    formApi = form;
    return (
        <Form {...form}>
            <HookFormInputOTP
                label={LABEL}
                length={LENGTH}
                name="code"
                pushPasswordManagerStrategy={NO_BADGE_TIMERS}
            />
        </Form>
    );
}

// input-otp re-reads the selection on timers of up to 50 ms after each change; letting
// them run before the file ends keeps them from firing after jsdom is torn down.
const INPUT_OTP_SETTLE_MS = 80;

afterEach(async () => {
    cleanup();
    formApi = undefined;
    await new Promise((resolve) => setTimeout(resolve, INPUT_OTP_SETTLE_MS));
});

describe("HookFormInputOTP", () => {
    it("offers the system one-time code and a numeric keyboard", () => {
        render(<Harness />);
        const input = screen.getByLabelText(LABEL);

        expect(input.getAttribute("autocomplete")).toBe("one-time-code");
        expect(input.getAttribute("inputmode")).toBe("numeric");
        expect(input.getAttribute("maxlength")).toBe(String(LENGTH));
    });

    it("draws one box per character", () => {
        const { container } = render(<Harness />);

        expect(
            container.querySelectorAll('[data-slot="input-otp-slot"]')
        ).toHaveLength(LENGTH);
    });

    it("hands the typed digits to the form", () => {
        render(<Harness />);

        fireEvent.change(screen.getByLabelText(LABEL), {
            target: { value: "048213" },
        });

        expect(formApi?.getValues("code")).toBe("048213");
    });

    it("refuses letters by default", () => {
        render(<Harness />);

        fireEvent.change(screen.getByLabelText(LABEL), {
            target: { value: "04a" },
        });

        expect(formApi?.getValues("code")).toBe("");
    });
});

import { describe, expect, it } from "vitest";
import {
    PARTIAL_EMULATORS_MESSAGE,
    planEmulatorRun,
    shellQuote,
    vitestArguments,
} from "../scripts/emulator-tests.mjs";

describe("planEmulatorRun", () => {
    it("reuses emulators that are already running", () => {
        expect(planEmulatorRun({ firestoreUp: true, storageUp: true })).toBe(
            "reuse"
        );
    });

    it("starts its own emulators when none is running", () => {
        expect(planEmulatorRun({ firestoreUp: false, storageUp: false })).toBe(
            "start"
        );
    });

    it.each([
        [{ firestoreUp: true, storageUp: false }],
        [{ firestoreUp: false, storageUp: true }],
    ])("refuses a half-running set %o", (state) => {
        expect(planEmulatorRun(state)).toBe("refuse");
    });

    it("tells the developer to restart the emulators", () => {
        expect(PARTIAL_EMULATORS_MESSAGE).toContain("pnpm emulators");
    });
});

describe("vitestArguments", () => {
    it("runs the whole suite when no file is given", () => {
        expect(vitestArguments([])[0]).toBe("run");
    });

    it("runs only the tests that reach the given files", () => {
        const args = vitestArguments(["(shared)/repositories/a.ts"]);
        expect(args[0]).toBe("related");
        expect(args).toContain("--passWithNoTests");
        expect(args.at(-1)).toBe("(shared)/repositories/a.ts");
    });
});

describe("shellQuote", () => {
    it("keeps parentheses, spaces and quotes literal", () => {
        expect(shellQuote("(shared)/a b.ts")).toBe("'(shared)/a b.ts'");
        expect(shellQuote("it's")).toBe("'it'\\''s'");
    });
});

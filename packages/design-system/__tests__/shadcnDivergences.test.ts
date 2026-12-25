import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * `pnpm bump-ui` overwrites every file named after a shadcn registry component. The fixes
 * below live inside those files, so this suite fails when an overwrite brings back the
 * upstream text. The list of files and the reason for each is in packages/CLAUDE.md.
 */
const SHEET_CLOSE_CLASS = /<SheetPrimitive\.Close className="([^"]*)"/;
const PRESSABLE_WITH_RING = /\bpressable\b.*focus-visible:ring-\[3px\]/;
const SWITCH_TRACK_MUTED = /data-\[state=unchecked\]:bg-muted-foreground\/\d+/;
const CHECKBOX_BORDER_MUTED = /\bborder-muted-foreground\/\d+/;
const COLLAPSE_TRANSITIONS = 4;
const BUTTON_BASE_CLASS = /cva\(\s*"([^"]*)"/;
const PRESSABLE = /\bpressable\b/;

function source(file: string): string {
    return readFileSync(
        path.resolve(__dirname, "../components/ui", file),
        "utf8"
    );
}

function functionBody(text: string, name: string): string {
    const start = text.indexOf(`function ${name}(`);
    if (start === -1) {
        return "";
    }
    const next = text.indexOf("\nfunction ", start + 1);
    return text.slice(start, next === -1 ? undefined : next);
}

const restoreHint = (file: string, what: string) =>
    `components/ui/${file} lost a local fix after a shadcn overwrite: restore ${what}`;

const MOBILE_SHEET_CLASS = /data-mobile="true"\s+className="([^"]*)"/;

describe("sidebar.tsx", () => {
    const sidebar = source("sidebar.tsx");
    const transitionLines = sidebar
        .split("\n")
        .filter((line) => line.includes("transition-["));

    it("keeps the four collapse transitions", () => {
        expect(transitionLines).toHaveLength(COLLAPSE_TRANSITIONS);
    });

    it.each(transitionLines.map((line) => [line.trim().slice(0, 60), line]))(
        "turns the transition off under reduced motion: %s",
        (_, line) => {
            expect(
                line,
                restoreHint("sidebar.tsx", "`motion-reduce:transition-none`")
            ).toContain("motion-reduce:transition-none");
            expect(
                line,
                restoreHint("sidebar.tsx", "`ease-(--ease-in-out)`")
            ).not.toContain("ease-linear");
        }
    );

    it("does not shrink the menu button under reduced motion", () => {
        expect(
            sidebar,
            restoreHint("sidebar.tsx", "`motion-reduce:active:scale-100`")
        ).toContain("active:scale-[0.98] motion-reduce:active:scale-100");
    });

    it("keeps a delay on the tooltip of the collapsed sidebar", () => {
        expect(
            sidebar,
            restoreHint(
                "sidebar.tsx",
                "`delayDuration={400} skipDelayDuration={300}` on its TooltipProvider (the registry wrapper defaults to 0)"
            )
        ).toContain(
            "<TooltipProvider delayDuration={400} skipDelayDuration={300}>"
        );
    });

    it("keeps the close button of the mobile sheet reachable", () => {
        const mobileSheet = sidebar.match(MOBILE_SHEET_CLASS)?.[1] ?? "";

        expect(
            mobileSheet,
            restoreHint("sidebar.tsx", "the mobile `SheetContent` class")
        ).toContain("w-(--sidebar-width)");
        expect(
            mobileSheet,
            restoreHint(
                "sidebar.tsx",
                "the visible close button: drop `[&>button]:hidden` from the mobile `SheetContent`"
            )
        ).not.toContain("[&>button]:hidden");
        expect(
            mobileSheet,
            restoreHint(
                "sidebar.tsx",
                "`[&_[data-sidebar=header]]:pr-10`, which keeps the header clear of the close button"
            )
        ).toContain("[&_[data-sidebar=header]]:pr-10");
    });
});

describe("tabs.tsx", () => {
    it("shows the focus ring on the focusable tab panel", () => {
        expect(
            functionBody(source("tabs.tsx"), "TabsContent"),
            restoreHint("tabs.tsx", "`focus-visible:ring-[3px]` on TabsContent")
        ).toContain("focus-visible:ring-[3px]");
    });
});

describe("label.tsx", () => {
    const label = source("label.tsx");

    it.each(["invalid", "required"])(
        "keeps the %s prop the composed inputs pass",
        (prop) => {
            expect(
                label,
                restoreHint("label.tsx", `the \`${prop}\` prop of Label`)
            ).toMatch(new RegExp(`\\b${prop}\\?:\\s*boolean`));
        }
    );

    it("hides the required asterisk from screen readers", () => {
        expect(
            label,
            restoreHint(
                "label.tsx",
                '`<span aria-hidden="true" className="text-destructive">`'
            )
        ).toContain('aria-hidden="true" className="text-destructive"');
    });
});

describe("sheet.tsx", () => {
    it("gives the close button the contract focus ring and press", () => {
        const sheet = source("sheet.tsx");
        const closeClass = sheet.match(SHEET_CLOSE_CLASS)?.[1];

        expect(
            closeClass,
            restoreHint(
                "sheet.tsx",
                "`pressable focus-visible:ring-[3px]` on the close button"
            )
        ).toMatch(PRESSABLE_WITH_RING);
    });
});

describe("select.tsx and native-select.tsx", () => {
    it.each(["select/components/select.tsx", "native-select.tsx"])(
        "keeps the dark hover fill light enough for the placeholder: %s",
        (file) => {
            const text = source(file);

            expect(
                text,
                restoreHint(
                    file,
                    "`dark:hover:bg-input/30` (the registry's /50)"
                )
            ).toContain("dark:hover:bg-input/30");
            expect(text).not.toContain("dark:hover:bg-input/50");
        }
    );
});

describe("switch.tsx and checkbox.tsx", () => {
    it("paints the unchecked switch track with muted-foreground", () => {
        expect(
            source("switch.tsx"),
            restoreHint(
                "switch.tsx",
                "`data-[state=unchecked]:bg-muted-foreground/70` (the --input track is 1.4:1 against the card)"
            )
        ).toMatch(SWITCH_TRACK_MUTED);
    });

    it("draws the partial checkbox apart from the checked one", () => {
        const checkbox = source("checkbox.tsx");
        const hint = restoreHint(
            "checkbox.tsx",
            "`MinusIcon` and the `data-[state=indeterminate]` fill"
        );

        expect(checkbox, hint).toContain("<MinusIcon");
        expect(checkbox, hint).toContain(
            "data-[state=indeterminate]:bg-primary"
        );
    });

    it("paints the empty checkbox border with muted-foreground", () => {
        expect(
            source("checkbox.tsx"),
            restoreHint(
                "checkbox.tsx",
                "`border-muted-foreground/70` (the --input border is 1.4:1 against the card)"
            )
        ).toMatch(CHECKBOX_BORDER_MUTED);
    });
});

describe("button.tsx", () => {
    const button = source("button.tsx");
    const baseClass = button.match(BUTTON_BASE_CLASS)?.[1] ?? "";

    it("keeps the contract press on every variant", () => {
        expect(
            baseClass,
            restoreHint(
                "button.tsx",
                "`pressable` at the start of the cva base class"
            )
        ).toMatch(PRESSABLE);
    });

    it("publishes the variant so the global focus ring can skip the destructive one", () => {
        expect(
            button,
            restoreHint(
                "button.tsx",
                "`data-variant={variant}` on the rendered element"
            )
        ).toContain("data-variant={variant}");
    });
});

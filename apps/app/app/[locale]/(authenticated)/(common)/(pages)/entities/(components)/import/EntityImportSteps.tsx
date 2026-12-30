"use client";

import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";

export const entityImportSteps = [
    "file",
    "columns",
    "review",
    "result",
] as const;

export type EntityImportStep = (typeof entityImportSteps)[number];

export function EntityImportSteps({ current }: { current: EntityImportStep }) {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.pages.common.entities.import.steps;

    return (
        <ol
            aria-label={copy.label}
            className="flex flex-wrap gap-x-6 gap-y-2 text-sm"
        >
            {entityImportSteps.map((step, index) => (
                <li
                    aria-current={step === current ? "step" : undefined}
                    className={cn(
                        "flex items-center gap-2",
                        step === current
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                    )}
                    key={step}
                >
                    <span
                        aria-hidden="true"
                        className={cn(
                            "flex size-6 items-center justify-center rounded-full border text-xs tabular-nums",
                            step === current
                                ? "border-foreground bg-foreground text-background"
                                : "border-input"
                        )}
                    >
                        {index + 1}
                    </span>
                    {copy[step]}
                </li>
            ))}
        </ol>
    );
}

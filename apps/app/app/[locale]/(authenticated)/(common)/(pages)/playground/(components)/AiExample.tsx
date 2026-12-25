"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormTextarea } from "@repo/design-system/components/form/hookform/hookformTextarea";
import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { CREDITS_INSUFFICIENT } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { CircleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { withLocalePath } from "@/shared/lib/localePath";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import {
    type AiGenerationStatus,
    useAiGeneration,
} from "../(hooks)/useAiGeneration";
import {
    type AiExampleFormValues,
    buildAiExampleFormSchema,
} from "../(validations)/aiExampleFormSchema";

function noteOf(
    status: AiGenerationStatus,
    truncated: boolean,
    statusCopy: { stopped: string; truncated: string; done: string }
): string {
    if (status === "stopped") {
        return statusCopy.stopped;
    }
    if (status !== "done") {
        return "";
    }
    return truncated ? statusCopy.truncated : statusCopy.done;
}

/** In the section, not a toast: it is about the text still on screen. */
function AiExampleError({ error }: { error: unknown }) {
    const { dictionary, locale } = getDictionary();
    const aiCopy = dictionary.apps.app.pages.common.playground.ai;

    return (
        <Alert variant="destructive">
            <CircleAlertIcon aria-hidden />
            <AlertTitle>{aiCopy.errorTitle}</AlertTitle>
            <AlertDescription>
                <p className="break-words">
                    {handleClientError(new FormattedError(error, locale))}
                </p>
                {apiErrorCodeOf(error) === CREDITS_INSUFFICIENT ? (
                    <Link
                        className="w-fit rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-destructive/70"
                        href={withLocalePath(locale, "/account?tab=billing")}
                    >
                        {aiCopy.buyCredits}
                    </Link>
                ) : null}
            </AlertDescription>
        </Alert>
    );
}

export function AiExample() {
    const { dictionary } = getDictionary();
    const aiCopy = dictionary.apps.app.pages.common.playground.ai;
    const { isImpersonating } = useAuthRequestPanel();
    const { status, text, truncated, error, start, stop } = useAiGeneration();

    const schema = useMemo(
        () => buildAiExampleFormSchema(dictionary),
        [dictionary]
    );
    const form = useForm<AiExampleFormValues>({
        resolver: zodResolver(schema),
        defaultValues: { prompt: "" },
    });

    const isGenerating = status === "waiting" || status === "streaming";
    const note = noteOf(status, truncated, aiCopy.status);

    return (
        <div className="flex min-w-0 flex-col gap-5">
            <Form {...form}>
                <form
                    className="flex flex-col gap-3"
                    noValidate
                    onSubmit={form.handleSubmit(({ prompt }) => start(prompt))}
                >
                    <HookFormTextarea
                        autoComplete="off"
                        className="max-h-60"
                        disabled={isGenerating}
                        hint={aiCopy.promptHint}
                        label={aiCopy.promptLabel}
                        name="prompt"
                        placeholder={aiCopy.promptPlaceholder}
                        required
                    />
                    {/* One element for both actions, so keyboard focus stays on it. */}
                    <Button
                        className="self-start"
                        disabled={isImpersonating}
                        onClick={(event) => {
                            if (!isGenerating) {
                                return;
                            }
                            // Stopping turns this back into a submit button before the
                            // browser runs the click's default action.
                            event.preventDefault();
                            // The second click of a double click must not stop.
                            if (event.detail <= 1) {
                                stop();
                            }
                        }}
                        type="submit"
                        variant={isGenerating ? "outline" : "default"}
                    >
                        {isGenerating ? aiCopy.stop : aiCopy.generate}
                    </Button>
                    {isImpersonating ? (
                        <p className="text-muted-foreground text-sm">
                            {aiCopy.readOnly}
                        </p>
                    ) : null}
                </form>
            </Form>

            {status === "failed" ? <AiExampleError error={error} /> : null}

            {/* Not a live region: every chunk would be read aloud. */}
            <section
                aria-busy={isGenerating}
                aria-label={aiCopy.responseLabel}
                className="flex min-h-24 min-w-0 flex-col gap-2 rounded-lg bg-muted/50 p-4"
            >
                <p className="font-medium text-muted-foreground text-xs">
                    {aiCopy.responseLabel}
                </p>
                {text ? (
                    <p className="whitespace-pre-wrap break-words text-sm">
                        {text}
                    </p>
                ) : (
                    <p className="text-muted-foreground text-sm">
                        {isGenerating ? aiCopy.status.generating : aiCopy.empty}
                    </p>
                )}
                {status === "stopped" || truncated ? (
                    <p className="text-muted-foreground text-xs">{note}</p>
                ) : null}
            </section>

            <output className="sr-only">
                {isGenerating ? aiCopy.status.generating : note}
            </output>
        </div>
    );
}

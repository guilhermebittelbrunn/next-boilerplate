"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useAlert } from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { PlaygroundSection } from "./PlaygroundSection";

export function FeatureFlagSection() {
    const { dictionary, locale } = getDictionary();
    const sectionCopy = dictionary.apps.app.pages.common.playground.featureFlag;
    const { errorAlert } = useAlert();
    const { mutate, isPending, isSuccess, reset } = useMutation({
        mutationFn: () => apiClient.featureFlag.example(),
        onError: (error) => {
            errorAlert(handleClientError(new FormattedError(error, locale)));
        },
    });

    return (
        <PlaygroundSection
            description={sectionCopy.description}
            id="feature-flag"
            title={sectionCopy.title}
        >
            <div className="flex flex-wrap items-center gap-3">
                <Button
                    loading={isPending}
                    onClick={() => {
                        reset();
                        mutate();
                    }}
                    type="button"
                >
                    {sectionCopy.action}
                </Button>
                <p aria-live="polite" className="text-muted-foreground text-sm">
                    {isSuccess ? sectionCopy.success : null}
                </p>
            </div>
        </PlaygroundSection>
    );
}

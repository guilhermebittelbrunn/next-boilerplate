"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@repo/design-system/components/ui/collapsible";
import { getDictionary } from "@repo/internationalization/client";
import { AccountPrivacyPanel } from "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPrivacyPanel";

/**
 * `GET /account` refuses an account that never confirmed its address, so the panel gets no
 * account and falls back to the password confirmation; one without a password learns it from
 * the API's refusal.
 */
export function ConfirmEmailDataRights() {
    const { dictionary } = getDictionary();
    const dataRightsCopy =
        dictionary.apps.app.pages.emailVerification.code.dataRights;

    return (
        <Collapsible className="flex flex-col gap-3">
            <CollapsibleTrigger asChild>
                <Button
                    className="self-center"
                    size="sm"
                    type="button"
                    variant="ghost"
                >
                    {dataRightsCopy.toggle}
                </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <Card className="gap-4 p-6 sm:p-8">
                    <p className="text-pretty text-muted-foreground text-sm">
                        {dataRightsCopy.description}
                    </p>
                    <AccountPrivacyPanel account={undefined} />
                </Card>
            </CollapsibleContent>
        </Collapsible>
    );
}

"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Label } from "@repo/design-system/components/ui/label";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import { CopyIcon, DownloadIcon } from "lucide-react";
import { useId, useState } from "react";
import { downloadTextFile } from "@/shared/lib/downloadTextFile";

type AccountRecoveryCodesProps = {
    codes: string[];
    onDone: () => void;
};

const RECOVERY_CODES_FILE = "recovery-codes.txt";

/** Shown once: closing it is the last time these codes exist in readable form. */
export function AccountRecoveryCodes({
    codes,
    onDone,
}: AccountRecoveryCodesProps) {
    const { dictionary } = getDictionary();
    const { successAlert } = useAlert();
    const acknowledgeId = useId();
    const [acknowledged, setAcknowledged] = useState(false);
    const recoveryCopy =
        dictionary.apps.app.pages.common.account.security.secondFactor.setup
            .stepRecovery;
    const asText = codes.join("\n");

    const copyCodes = async () => {
        await navigator.clipboard.writeText(asText);
        successAlert(recoveryCopy.copied);
    };

    return (
        <div className="flex flex-col gap-4">
            <ul
                aria-label={recoveryCopy.listLabel}
                className="grid grid-cols-1 gap-2 rounded-lg bg-muted p-4 font-mono text-sm tabular-nums sm:grid-cols-2"
            >
                {codes.map((code) => (
                    <li className="select-all" key={code} translate="no">
                        {code}
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap gap-2">
                <Button
                    onClick={copyCodes}
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    <CopyIcon aria-hidden className="size-4" />
                    {recoveryCopy.copy}
                </Button>
                <Button
                    onClick={() =>
                        downloadTextFile(RECOVERY_CODES_FILE, `${asText}\n`)
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    <DownloadIcon aria-hidden className="size-4" />
                    {recoveryCopy.download}
                </Button>
            </div>
            <div className="flex items-start gap-2">
                <Checkbox
                    checked={acknowledged}
                    className="hit-area"
                    id={acknowledgeId}
                    onCheckedChange={(checked) =>
                        setAcknowledged(checked === true)
                    }
                />
                <Label className="leading-snug" htmlFor={acknowledgeId}>
                    {recoveryCopy.acknowledge}
                </Label>
            </div>
            <Button
                className="self-end"
                disabled={!acknowledged}
                onClick={onDone}
                type="button"
            >
                {recoveryCopy.done}
            </Button>
        </div>
    );
}

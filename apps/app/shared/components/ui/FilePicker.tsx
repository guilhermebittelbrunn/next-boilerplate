"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { UploadIcon } from "lucide-react";
import { useId, useRef } from "react";

type FilePickerProps = {
    accept: string;
    buttonLabel: string;
    onSelect: (file: File) => void;
    fileName?: string | null;
    hint?: string;
    error?: string | null;
    disabled?: boolean;
    loading?: boolean;
};

/**
 * A button that opens the system's file dialog and hands the file over. Nothing is
 * uploaded here, and the native input stays out of the tab order.
 */
export function FilePicker({
    accept,
    buttonLabel,
    onSelect,
    fileName,
    hint,
    error,
    disabled = false,
    loading = false,
}: FilePickerProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const hintId = useId();
    const errorId = useId();
    const describedBy = [hint ? hintId : null, error ? errorId : null]
        .filter(Boolean)
        .join(" ");

    return (
        <div className="flex min-w-0 flex-col items-start gap-2">
            <input
                accept={accept}
                className="hidden"
                disabled={disabled}
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    // Cleared so that picking the same file again, after fixing it,
                    // still fires a change.
                    event.target.value = "";
                    if (file) {
                        onSelect(file);
                    }
                }}
                ref={inputRef}
                tabIndex={-1}
                type="file"
            />
            <Button
                aria-describedby={describedBy || undefined}
                disabled={disabled}
                loading={loading}
                onClick={() => inputRef.current?.click()}
                type="button"
            >
                <UploadIcon aria-hidden="true" />
                {buttonLabel}
            </Button>
            {fileName ? (
                <p className="wrap-anywhere max-w-full font-medium text-sm">
                    {fileName}
                </p>
            ) : null}
            {hint ? (
                <p className="text-muted-foreground text-xs" id={hintId}>
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p
                    className="text-pretty text-destructive text-sm"
                    id={errorId}
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
        </div>
    );
}

"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import { ENTITY_IMPORT_MAX_ROWS } from "@repo/sdk/src/types";
import { DownloadIcon } from "lucide-react";
import { FilePicker } from "@/shared/components/ui/FilePicker";
import {
    buildCsv,
    CSV_MIME_TYPE,
    csvDelimiterFor,
} from "@/shared/lib/buildCsv";
import { downloadTextFile } from "@/shared/lib/downloadTextFile";
import {
    entityCsvFields,
    entityCsvHeaders,
    requiredEntityCsvFields,
} from "../../(validations)/entityCsv";

type EntityImportFileStepProps = {
    fileName: string | null;
    error: string | null;
    disabled: boolean;
    reading: boolean;
    onSelect: (file: File) => void;
};

export function EntityImportFileStep({
    fileName,
    error,
    disabled,
    reading,
    onSelect,
}: EntityImportFileStepProps) {
    const { dictionary, locale } = getDictionary();
    const entities = dictionary.apps.app.pages.common.entities;
    const copy = entities.import.file;

    const downloadTemplate = () =>
        downloadTextFile(
            `${copy.templateFileName}.csv`,
            buildCsv(entityCsvHeaders(dictionary), [], csvDelimiterFor(locale)),
            CSV_MIME_TYPE
        );

    return (
        <div className="flex flex-col gap-6">
            <p className="text-pretty text-muted-foreground text-sm">
                {copy.description.replace(
                    "{max}",
                    new Intl.NumberFormat(locale).format(ENTITY_IMPORT_MAX_ROWS)
                )}
            </p>
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
                <FilePicker
                    accept=".csv,text/csv"
                    buttonLabel={fileName ? copy.replace : copy.choose}
                    disabled={disabled}
                    error={error}
                    fileName={fileName}
                    hint={copy.hint}
                    loading={reading}
                    onSelect={onSelect}
                />
                <Button
                    onClick={downloadTemplate}
                    type="button"
                    variant="outline"
                >
                    <DownloadIcon aria-hidden="true" />
                    {copy.template}
                </Button>
            </div>
            <div className="flex flex-col gap-2">
                <h3 className="font-medium text-sm">{copy.columnsTitle}</h3>
                <dl className="divide-y divide-border text-sm">
                    {entityCsvFields.map((field) => (
                        <div
                            className="grid gap-1 py-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4"
                            key={field}
                        >
                            <dt>
                                {entities.form[field]}
                                {requiredEntityCsvFields.includes(field) ? (
                                    <span className="text-muted-foreground">
                                        {` (${copy.required})`}
                                    </span>
                                ) : null}
                            </dt>
                            <dd className="text-pretty text-muted-foreground">
                                {copy.accepts[field]}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </div>
    );
}

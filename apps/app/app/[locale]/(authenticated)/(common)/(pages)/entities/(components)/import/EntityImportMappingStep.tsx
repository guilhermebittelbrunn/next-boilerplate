"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HookFormSelect } from "@repo/design-system/components/form/hookform/hookformSelect";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import type { CsvRow } from "@/shared/lib/parseCsv";
import {
    entityCsvFields,
    requiredEntityCsvFields,
} from "../../(validations)/entityCsv";
import {
    buildEntityImportMappingSchema,
    type EntityImportMappingValues,
    entityImportSkip,
} from "../../(validations)/entityImportMappingSchema";

const SAMPLE_MAX = 60;

type EntityImportMappingStepProps = {
    header: string[];
    rows: CsvRow[];
    defaultValues: EntityImportMappingValues;
    onSubmit: (values: EntityImportMappingValues) => void;
    onBack: (values: EntityImportMappingValues) => void;
};

export function EntityImportMappingStep({
    header,
    rows,
    defaultValues,
    onSubmit,
    onBack,
}: EntityImportMappingStepProps) {
    const { dictionary } = getDictionary();
    const entities = dictionary.apps.app.pages.common.entities;
    const copy = entities.import.mapping;
    const schema = useMemo(
        () => buildEntityImportMappingSchema(dictionary),
        [dictionary]
    );
    const form = useForm<EntityImportMappingValues>({
        resolver: zodResolver(schema),
        defaultValues,
    });
    const values = form.watch();

    const columnOptions = header.map((name, index) => ({
        value: String(index),
        label:
            name || copy.unnamedColumn.replace("{position}", String(index + 1)),
    }));

    const sampleOf = (column: string) => {
        if (column === "" || column === entityImportSkip) {
            return;
        }
        const value = rows
            .map((row) => row.cells[Number(column)]?.trim())
            .find(Boolean);
        if (!value) {
            return;
        }
        const sample =
            value.length > SAMPLE_MAX
                ? `${value.slice(0, SAMPLE_MAX)}…`
                : value;
        // A function, since `$&` and `$$` in the file's own text are replacement patterns.
        return copy.sample.replace("{value}", () => sample);
    };

    return (
        <Form {...form}>
            <form
                className="flex w-full flex-col gap-4"
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
            >
                <p className="text-pretty text-muted-foreground text-sm">
                    {copy.description}
                </p>
                <FormContainer>
                    {entityCsvFields.map((field) => {
                        const required =
                            requiredEntityCsvFields.includes(field);
                        return (
                            <div className="wrap-anywhere min-w-0" key={field}>
                                <HookFormSelect<EntityImportMappingValues>
                                    description={sampleOf(values[field])}
                                    label={entities.form[field]}
                                    name={field}
                                    options={
                                        required
                                            ? columnOptions
                                            : [
                                                  {
                                                      value: entityImportSkip,
                                                      label: copy.skip,
                                                  },
                                                  ...columnOptions,
                                              ]
                                    }
                                    placeholder={copy.choose}
                                    required={required}
                                />
                            </div>
                        );
                    })}
                </FormContainer>
                <Footer
                    backLabel={copy.back}
                    confirmLabel={copy.continue}
                    onBack={() => onBack(form.getValues())}
                />
            </form>
        </Form>
    );
}

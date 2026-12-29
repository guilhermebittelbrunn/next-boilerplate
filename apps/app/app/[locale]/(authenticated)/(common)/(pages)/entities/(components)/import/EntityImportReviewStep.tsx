"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Table } from "@repo/design-system/components/ui/table";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import { getDictionary } from "@repo/internationalization/client";
import { DownloadIcon } from "lucide-react";
import { Footer } from "@/shared/components/ui/Footer";
import { MetricStrip } from "@/shared/components/ui/MetricStrip";
import type {
    InvalidImportRow,
    ReadyImportRow,
} from "../../(validations)/entityCsv";

type EntityImportReviewStepProps = {
    ready: ReadyImportRow[];
    invalid: InvalidImportRow[];
    /** Cost and balance, when records are charged and the balance covers them. */
    creditNote: string | null;
    blocked: boolean;
    onConfirm: () => void;
    onBack: () => void;
    onDownloadErrors: () => void;
};

const PAGE_SIZE = 10;
const CELL_TEXT = "block min-w-40 max-w-xs wrap-anywhere";

export function EntityImportReviewStep({
    ready,
    invalid,
    creditNote,
    blocked,
    onConfirm,
    onBack,
    onDownloadErrors,
}: EntityImportReviewStepProps) {
    const { dictionary, locale } = getDictionary();
    const entities = dictionary.apps.app.pages.common.entities;
    const copy = entities.import.review;
    const numberFormat = new Intl.NumberFormat(locale);
    // The month in words, so that a day and month read the wrong way round shows up.
    const dateFormat = new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeZone: "UTC",
    });

    const problemRows = invalid.flatMap(({ line, problems }) =>
        problems.map(({ field, message }, index) => ({
            key: `${line}-${index}`,
            line,
            field: field ? entities.form[field] : copy.wholeRow,
            message,
        }))
    );
    const readyRows = ready.map(({ line, record }) => ({
        key: String(line),
        line,
        name: record.name,
        type: entities.list.typeLabels[record.type],
        birthdate: record.birthdate
            ? dateFormat.format(new Date(`${record.birthdate}T00:00:00Z`))
            : "",
        enabled: record.enabled
            ? entities.list.enabledLabels.yes
            : entities.list.enabledLabels.no,
    }));
    const confirmLabel =
        ready.length === 1
            ? copy.confirm.one
            : copy.confirm.other.replace(
                  "{count}",
                  numberFormat.format(ready.length)
              );

    return (
        <div className="flex flex-col gap-4">
            <MetricStrip
                items={[
                    {
                        key: "rows",
                        label: copy.totals.rows,
                        value: ready.length + invalid.length,
                    },
                    {
                        key: "ready",
                        label: copy.totals.ready,
                        value: ready.length,
                    },
                    {
                        key: "invalid",
                        label: copy.totals.invalid,
                        value: invalid.length,
                    },
                ]}
                locale={locale}
            />
            {creditNote ? (
                <p className="text-muted-foreground text-sm tabular-nums">
                    {creditNote}
                </p>
            ) : null}
            <Tabs defaultValue={invalid.length > 0 ? "invalid" : "ready"}>
                <TabsList>
                    <TabsTrigger value="invalid">
                        {copy.totals.invalid}
                    </TabsTrigger>
                    <TabsTrigger value="ready">{copy.totals.ready}</TabsTrigger>
                </TabsList>
                <TabsContent className="flex flex-col gap-3" value="invalid">
                    <Table
                        columns={[
                            { title: copy.columns.line, dataIndex: "line" },
                            { title: copy.columns.field, dataIndex: "field" },
                            {
                                title: copy.columns.problem,
                                dataIndex: "message",
                                render: (value: string) => (
                                    <span className={CELL_TEXT}>{value}</span>
                                ),
                            },
                        ]}
                        dataSource={problemRows}
                        locale={{ emptyText: copy.noInvalid }}
                        pagination={{
                            pageSize: PAGE_SIZE,
                            hideOnSinglePage: true,
                        }}
                        rowKey="key"
                        variant="flush"
                    />
                    {invalid.length > 0 ? (
                        <Button
                            className="self-start"
                            onClick={onDownloadErrors}
                            type="button"
                            variant="outline"
                        >
                            <DownloadIcon aria-hidden="true" />
                            {copy.downloadErrors}
                        </Button>
                    ) : null}
                </TabsContent>
                <TabsContent value="ready">
                    <Table
                        columns={[
                            { title: copy.columns.line, dataIndex: "line" },
                            {
                                title: entities.form.name,
                                dataIndex: "name",
                                render: (value: string) => (
                                    <span className={CELL_TEXT}>{value}</span>
                                ),
                            },
                            { title: entities.form.type, dataIndex: "type" },
                            {
                                title: entities.form.birthdate,
                                dataIndex: "birthdate",
                            },
                            {
                                title: entities.form.enabled,
                                dataIndex: "enabled",
                            },
                        ]}
                        dataSource={readyRows}
                        locale={{ emptyText: copy.noReady }}
                        pagination={{
                            pageSize: PAGE_SIZE,
                            hideOnSinglePage: true,
                        }}
                        rowKey="key"
                        variant="flush"
                    />
                </TabsContent>
            </Tabs>
            <Footer
                backLabel={copy.back}
                confirmLabel={confirmLabel}
                disabled={blocked || ready.length === 0}
                onBack={onBack}
                onConfirm={onConfirm}
            />
        </div>
    );
}

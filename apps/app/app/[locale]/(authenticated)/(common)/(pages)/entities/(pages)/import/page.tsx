"use client";

import {
    getDictionary,
    loadClientDictionary,
} from "@repo/internationalization/client";
import { locales } from "@repo/internationalization/utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { Container } from "@/shared/components/ui/Container";
import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { PlanGate } from "@/shared/components/ui/PlanGate";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { CSV_MIME_TYPE } from "@/shared/lib/buildCsv";
import { downloadTextFile } from "@/shared/lib/downloadTextFile";
import { entityPlanRequirement } from "@/shared/lib/entityPlanRequirement";
import type { CsvRow } from "@/shared/lib/parseCsv";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../paths";
import { useFindCreditBalance } from "../../../account/(hooks)/useFindCreditBalance";
import { EntityImportFileStep } from "../../(components)/import/EntityImportFileStep";
import { EntityImportMappingStep } from "../../(components)/import/EntityImportMappingStep";
import {
    EntityImportQuotaNotice,
    entityImportCreditNote,
    entityImportQuota,
} from "../../(components)/import/EntityImportQuotaNotice";
import { EntityImportResultStep } from "../../(components)/import/EntityImportResultStep";
import { EntityImportReviewStep } from "../../(components)/import/EntityImportReviewStep";
import {
    type EntityImportStep,
    EntityImportSteps,
} from "../../(components)/import/EntityImportSteps";
import {
    entityImportStatus,
    useEntityImport,
} from "../../(hooks)/useEntityImport";
import { useEntityUsage } from "../../(hooks)/useEntityUsage";
import {
    buildEntityErrorsCsv,
    checkEntityCsvRows,
    matchEntityCsvColumns,
} from "../../(validations)/entityCsv";
import {
    type EntityImportSource,
    readEntityImportFile,
} from "../../(validations)/entityImportFile";
import {
    type EntityImportMappingValues,
    fromMappingValues,
    toMappingValues,
} from "../../(validations)/entityImportMappingSchema";

export default function ImportEntitiesPage() {
    const { isImpersonating } = useAuthRequestPanel();
    const { dictionary, locale } = getDictionary();
    const routes = COMMON_ROUTES(dictionary, locale);
    const entities = dictionary.apps.app.pages.common.entities;
    const copy = entities.import;

    const [step, setStep] = useState<EntityImportStep>("file");
    const [source, setSource] = useState<EntityImportSource | null>(null);
    const [mapping, setMapping] = useState<EntityImportMappingValues | null>(
        null
    );
    const [fileError, setFileError] = useState<string | null>(null);
    const [reading, setReading] = useState(false);
    const [closed, setClosed] = useState(false);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const shownStepRef = useRef<EntityImportStep>(step);

    const { data: usage } = useEntityUsage({ refetchOnMount: "always" });
    const { data: credits } = useFindCreditBalance({
        enabled: usage?.creditCost != null,
        refetchOnMount: "always",
    });
    const { run, start, resume, isSending, errorMessage } = useEntityImport();

    const status = entityImportStatus({
        run,
        isSending,
        closed,
        failed: errorMessage !== null,
    });
    const { confirmNavigation } = useUnsavedChangesGuard(
        source !== null && status !== "done"
    );

    useEffect(() => {
        if (shownStepRef.current !== step) {
            shownStepRef.current = step;
            headingRef.current?.focus();
        }
    }, [step]);

    const { ready, invalid } = useMemo(
        () =>
            source && mapping
                ? checkEntityCsvRows(source.rows, {
                      mapping: fromMappingValues(mapping),
                      columnCount: source.header.length,
                      dictionary,
                      locale,
                  })
                : { ready: [], invalid: [] },
        [source, mapping, dictionary, locale]
    );

    const readFile = async (file: File) => {
        setFileError(null);
        setReading(true);
        // Column names and values may come in any of the three languages.
        await Promise.allSettled(
            locales.map((each) => loadClientDictionary("app", each))
        );
        const result = await readEntityImportFile(file, dictionary, locale);
        setReading(false);
        if (!result.ok) {
            // Otherwise the error would sit under the name of the previous file.
            setSource(null);
            setFileError(result.message);
            return;
        }
        setSource(result.source);
        setMapping(
            toMappingValues(matchEntityCsvColumns(result.source.header))
        );
        setStep("columns");
    };

    const downloadErrors = (rows: (CsvRow & { message: string })[]) =>
        downloadTextFile(
            `${copy.result.errorsFileName}.csv`,
            buildEntityErrorsCsv({
                header: source?.header ?? [],
                rows,
                dictionary,
                locale,
            }),
            CSV_MIME_TYPE
        );

    const invalidWithReason = invalid.map((row) => ({
        ...row,
        message: row.problems.map((problem) => problem.message).join(" "),
    }));
    const rejected = run?.rejected ?? [];
    const notSent = run ? ready.slice(run.sent) : [];
    const unconfirmed = run?.unconfirmed ?? 0;

    const downloadAllErrors = () =>
        downloadErrors([
            ...invalidWithReason,
            ...rejected.map((index) => ({
                ...ready[index],
                message: copy.rowErrors.refusedByServer,
            })),
            ...notSent.map((row, index) => ({
                ...row,
                message:
                    index < unconfirmed
                        ? copy.rowErrors.unconfirmed
                        : copy.rowErrors.notSent,
            })),
        ]);

    const quota = entityImportQuota(
        ready.length,
        usage,
        credits?.balance ?? null
    );
    const titles: Record<EntityImportStep, string> = {
        file: copy.file.title,
        columns: copy.mapping.title,
        review: copy.review.title,
        result: copy.result.title,
    };

    const flow = (
        <div className="flex w-full flex-col gap-6">
            <ImpersonationReadOnlyNotice />
            <EntityImportSteps current={step} />
            {step === "review" ? (
                <EntityImportQuotaNotice quota={quota} rows={ready.length} />
            ) : null}
            <FormSurface>
                <div className="flex flex-col gap-4">
                    <h2
                        className="rounded-sm font-semibold text-lg tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                        ref={headingRef}
                        tabIndex={-1}
                    >
                        {titles[step]}
                    </h2>
                    {step === "file" ? (
                        <EntityImportFileStep
                            disabled={isImpersonating}
                            error={fileError}
                            fileName={source?.fileName ?? null}
                            onSelect={readFile}
                            reading={reading}
                        />
                    ) : null}
                    {step === "columns" && source && mapping ? (
                        <EntityImportMappingStep
                            defaultValues={mapping}
                            header={source.header}
                            onBack={(values) => {
                                setMapping(values);
                                setStep("file");
                            }}
                            onSubmit={(values) => {
                                setMapping(values);
                                setStep("review");
                            }}
                            rows={source.rows}
                        />
                    ) : null}
                    {step === "review" ? (
                        <EntityImportReviewStep
                            blocked={
                                isImpersonating ||
                                quota.overLimit ||
                                quota.overBalance
                            }
                            creditNote={entityImportCreditNote(
                                quota,
                                copy.review.creditCost,
                                locale
                            )}
                            invalid={invalid}
                            onBack={() => setStep("columns")}
                            onConfirm={() => {
                                setStep("result");
                                start(ready.map((row) => row.record));
                            }}
                            onDownloadErrors={() =>
                                downloadErrors(invalidWithReason)
                            }
                            ready={ready}
                        />
                    ) : null}
                    {step === "result" && run ? (
                        <EntityImportResultStep
                            errorMessage={errorMessage}
                            imported={run.imported}
                            leftOut={
                                invalid.length +
                                rejected.length +
                                notSent.length
                            }
                            onDownloadErrors={downloadAllErrors}
                            onFinish={() => setClosed(true)}
                            onResume={resume}
                            onViewList={() =>
                                confirmNavigation(routes.entities.list.url)
                            }
                            sent={run.sent}
                            status={status}
                            total={run.total}
                        />
                    ) : null}
                </div>
            </FormSurface>
        </div>
    );

    const planRequirement = entityPlanRequirement();

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                    {
                        label: routes.entities.list.label,
                        href: routes.entities.list.url,
                    },
                ]}
                page={routes.entities.import.label}
            />
            <Container
                contentOnly
                header={<PageHeader title={routes.entities.import.label} />}
                width="narrow"
            >
                {planRequirement ? (
                    <PlanGate
                        loadingFallback={<FormSkeleton />}
                        requirement={planRequirement}
                    >
                        {flow}
                    </PlanGate>
                ) : (
                    flow
                )}
            </Container>
        </>
    );
}

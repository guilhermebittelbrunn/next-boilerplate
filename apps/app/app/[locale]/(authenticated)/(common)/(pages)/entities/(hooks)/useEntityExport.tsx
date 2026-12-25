import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import { ENTITY_EXPORT_MAX_ROWS, type EntityDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import {
    buildCsv,
    CSV_MIME_TYPE,
    csvDelimiterFor,
} from "@/shared/lib/buildCsv";
import { apiClient } from "@/shared/lib/client";
import { downloadTextFile } from "@/shared/lib/downloadTextFile";
import { entityCsvHeaders, entityToCsvCells } from "../(validations)/entityCsv";

const EXPORT_PAGE_SIZE = 100;

export async function fetchEntitiesForExport(): Promise<{
    items: EntityDTO[];
    truncated: boolean;
}> {
    const items: EntityDTO[] = [];
    let cursor: string | null = null;
    do {
        const page: Awaited<ReturnType<typeof apiClient.entity.exportPage>> =
            await apiClient.entity.exportPage({
                limit: EXPORT_PAGE_SIZE,
                cursor,
            });
        items.push(...page.items);
        cursor = page.nextCursor;
    } while (cursor && items.length < ENTITY_EXPORT_MAX_ROWS);

    return {
        items: items.slice(0, ENTITY_EXPORT_MAX_ROWS),
        truncated: items.length > ENTITY_EXPORT_MAX_ROWS || cursor !== null,
    };
}

/** A mutation, not a query: the whole list has no reason to sit in the cache. */
export const useEntityExport = () => {
    const { dictionary, locale } = getDictionary();
    const { successAlert, warningAlert, errorAlert } = useAlert();
    const exportingRef = useRef(false);
    const entities = dictionary.apps.app.pages.common.entities;

    const mutation = useMutation({
        mutationFn: fetchEntitiesForExport,
        onSuccess: ({ items, truncated }) => {
            const csv = buildCsv(
                [...entityCsvHeaders(dictionary), entities.form.createdAt],
                items.map((entity) => [
                    ...entityToCsvCells(entity, dictionary),
                    entity.createdAt,
                ]),
                csvDelimiterFor(locale)
            );
            const day = new Date().toISOString().slice(0, "YYYY-MM-DD".length);
            downloadTextFile(
                `${entities.export.fileName}-${day}.csv`,
                csv,
                CSV_MIME_TYPE
            );

            const count = new Intl.NumberFormat(locale).format(items.length);
            if (truncated) {
                warningAlert(
                    entities.export.truncated.replace("{count}", count)
                );
                return;
            }
            const message =
                items.length === 1
                    ? entities.export.success.one
                    : entities.export.success.other;
            successAlert(message.replace("{count}", count));
        },
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSettled: () => {
            exportingRef.current = false;
        },
    });

    const exportList = () => {
        if (exportingRef.current) {
            return;
        }
        exportingRef.current = true;
        mutation.mutate();
    };

    return { exportList, isExporting: mutation.isPending };
};

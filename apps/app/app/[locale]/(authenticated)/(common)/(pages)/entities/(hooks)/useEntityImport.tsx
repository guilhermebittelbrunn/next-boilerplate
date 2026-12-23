import { getDictionary } from "@repo/internationalization/client";
import {
    ENTITY_IMPORT_BATCH_MAX_BYTES,
    ENTITY_IMPORT_BATCH_MAX_ROWS,
    type ImportEntitiesRequest,
    type ImportEntitiesResultDTO,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import { splitIntoBatches } from "@/shared/lib/splitIntoBatches";

type ImportRow = ImportEntitiesRequest["rows"][number];

/** Room for `importId` and the brackets around the rows of one request. */
const ENVELOPE_BYTES = 1024;

export type EntityImportRun = {
    importId: string;
    batches: ImportRow[][];
    /** First batch the API has not answered yet. */
    next: number;
    total: number;
    sent: number;
    /** Rows of the next batch the API may have written before the answer was lost. */
    unconfirmed: number;
    imported: number;
    /** `index` of each row the API refused. */
    rejected: number[];
};

export function startEntityImportRun(
    records: ImportRow["record"][]
): EntityImportRun {
    return {
        importId: crypto.randomUUID(),
        batches: splitIntoBatches(
            records.map((record, index) => ({ index, record })),
            {
                maxItems: ENTITY_IMPORT_BATCH_MAX_ROWS,
                maxBytes: ENTITY_IMPORT_BATCH_MAX_BYTES - ENVELOPE_BYTES,
            }
        ),
        next: 0,
        total: records.length,
        sent: 0,
        unconfirmed: 0,
        imported: 0,
        rejected: [],
    };
}

/** Sends what is left, one batch at a time, and stops at the first failure. */
export async function sendEntityImport(
    run: EntityImportRun,
    {
        shouldContinue,
        onProgress,
    }: {
        shouldContinue: () => boolean;
        onProgress: (run: EntityImportRun) => void;
    }
): Promise<void> {
    while (run.next < run.batches.length && shouldContinue()) {
        const rows = run.batches[run.next];
        let result: ImportEntitiesResultDTO;
        try {
            result = await apiClient.entity.importBatch({
                importId: run.importId,
                rows,
            });
        } catch (error) {
            // A 4xx says nothing about an earlier attempt, so it does not clear the mark.
            if (
                new FormattedError(error).status >=
                HTTP_STATUS.INTERNAL_SERVER_ERROR
            ) {
                run.unconfirmed = rows.length;
                onProgress({ ...run });
            }
            throw error;
        }
        run.next += 1;
        run.sent += rows.length;
        run.unconfirmed = 0;
        run.imported += result.created + result.existing;
        run.rejected.push(...result.rejected);
        onProgress({ ...run });
    }
}

export type EntityImportStatus = "sending" | "interrupted" | "done";

/** `closed` is the person giving up on what an interrupted run did not send. */
export function entityImportStatus({
    run,
    isSending,
    closed,
    failed,
}: {
    run: EntityImportRun | null;
    isSending: boolean;
    closed: boolean;
    failed: boolean;
}): EntityImportStatus {
    if (!run || isSending) {
        return "sending";
    }
    if (closed || run.sent === run.total) {
        return "done";
    }
    return failed ? "interrupted" : "sending";
}

export const useEntityImport = () => {
    const { locale } = getDictionary();
    const queryClient = useQueryClient();
    const runRef = useRef<EntityImportRun | null>(null);
    const sendingRef = useRef(false);
    const mountedRef = useRef(true);
    const [run, setRun] = useState<EntityImportRun | null>(null);

    // Leaving the page lets the batch in flight finish and sends no other.
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const mutation = useMutation({
        mutationFn: (current: EntityImportRun) =>
            sendEntityImport(current, {
                shouldContinue: () => mountedRef.current,
                onProgress: setRun,
            }),
        // Not awaited: the mutation would stay pending, and the screen on "sending", until
        // the refetches end.
        onSettled: (_data, _error, current) => {
            sendingRef.current = false;
            if (current.imported === 0 && current.unconfirmed === 0) {
                return;
            }
            for (const queryKey of [
                queryKeys.entities.list(),
                queryKeys.entities.summary(),
                queryKeys.entities.usage(),
                queryKeys.payments.credits(),
            ]) {
                queryClient.invalidateQueries({ queryKey });
            }
        },
    });

    const send = () => {
        if (sendingRef.current || !runRef.current) {
            return;
        }
        sendingRef.current = true;
        mutation.mutate(runRef.current);
    };

    /** The rows are frozen here: a retry sends the same ones under the same `importId`. */
    const start = (records: ImportRow["record"][]) => {
        if (sendingRef.current) {
            return;
        }
        runRef.current = startEntityImportRun(records);
        setRun({ ...runRef.current });
        send();
    };

    return {
        run,
        start,
        resume: send,
        isSending: mutation.isPending,
        errorMessage: mutation.error
            ? handleClientError(new FormattedError(mutation.error, locale))
            : null,
    };
};

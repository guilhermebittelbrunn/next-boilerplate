import { getDictionary } from "@repo/internationalization/client";
import {
    ENTITY_IMPORT_BATCH_MAX_BYTES,
    ENTITY_IMPORT_BATCH_MAX_ROWS,
    type ImportEntitiesRequest,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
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
        const result = await apiClient.entity.importBatch({
            importId: run.importId,
            rows,
        });
        run.next += 1;
        run.sent += rows.length;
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
        onSettled: async (_data, _error, current) => {
            sendingRef.current = false;
            if (current.imported === 0) {
                return;
            }
            await Promise.all(
                [
                    queryKeys.entities.list(),
                    queryKeys.entities.summary(),
                    queryKeys.entities.usage(),
                    queryKeys.payments.credits(),
                ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
            );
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

import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { buildCsv, CSV_MIME_TYPE } from "@/shared/lib/buildCsv";
import { apiClient } from "@/shared/lib/client";
import { downloadTextFile } from "@/shared/lib/downloadTextFile";

export function buildWaitlistFileName(at: Date): string {
    return `waitlist-${at.toISOString().slice(0, "YYYY-MM-DD".length)}.csv`;
}

/** A mutation, not a query: the list carries personal data and has no reason to sit in the cache. */
export const useWaitlistExport = () => {
    const { dictionary, locale } = getDictionary();
    const columnsCopy =
        dictionary.apps.app.pages.admin.home.waitlist.export.columns;
    const { errorAlert } = useAlert();
    const exportingRef = useRef(false);

    const mutation = useMutation({
        mutationFn: () => apiClient.waitlist.export(),
        onSuccess: (entries) => {
            const csv = buildCsv(
                [
                    columnsCopy.email,
                    columnsCopy.locale,
                    columnsCopy.source,
                    columnsCopy.createdAt,
                    columnsCopy.launchNotice,
                ],
                entries.map((entry) => [
                    entry.email,
                    entry.locale,
                    entry.source,
                    entry.createdAt,
                    entry.launchNotice ?? "",
                ])
            );
            downloadTextFile(
                buildWaitlistFileName(new Date()),
                csv,
                CSV_MIME_TYPE
            );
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

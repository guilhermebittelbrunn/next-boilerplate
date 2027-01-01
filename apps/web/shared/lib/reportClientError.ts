import { claimClientErrorReport } from "@repo/shared/utils/helpers/clientErrorReport";

export function reportClientError(error: unknown): void {
    if (process.env.CLIENT_ERROR_REPORTING_ENABLED !== "true") {
        return;
    }
    const report = claimClientErrorReport(error);
    if (!report) {
        return;
    }
    // Loaded on demand so the SDK stays out of the pages that never break.
    import("@/shared/lib/client")
        .then(({ apiClient }) => apiClient.clientError.report(report))
        .catch(() => {
            // The error screen is already up; a report that fails has nothing to add to it.
        });
}

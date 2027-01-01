import { z } from "zod";

const MAX_REPORTS_PER_REQUEST = 100;

const optionalText = z.string().nullish();

// Only what may reach the log is declared: the parse drops everything else.
const reportUriSchema = z.object({
    "csp-report": z.object({
        "document-uri": z.string(),
        "effective-directive": optionalText,
        "violated-directive": optionalText,
        "blocked-uri": optionalText,
        "source-file": optionalText,
        disposition: optionalText,
    }),
});

const reportingApiSchema = z.object({
    type: z.literal("csp-violation"),
    body: z.object({
        documentURL: z.string(),
        effectiveDirective: optionalText,
        blockedURL: optionalText,
        sourceFile: optionalText,
        disposition: optionalText,
    }),
});

export type RawCspReport = {
    page: string;
    directive: string;
    blocked: string;
    source: string;
    disposition: string;
};

function parseReport(value: unknown): RawCspReport | null {
    const legacy = reportUriSchema.safeParse(value);
    if (legacy.success) {
        const report = legacy.data["csp-report"];
        return {
            page: report["document-uri"],
            directive:
                report["effective-directive"] ||
                report["violated-directive"]?.split(" ")[0] ||
                "",
            blocked: report["blocked-uri"] ?? "",
            source: report["source-file"] ?? "",
            disposition: report.disposition ?? "",
        };
    }

    const current = reportingApiSchema.safeParse(value);
    if (!current.success) {
        return null;
    }
    const { body } = current.data;
    return {
        page: body.documentURL,
        directive: body.effectiveDirective ?? "",
        blocked: body.blockedURL ?? "",
        source: body.sourceFile ?? "",
        disposition: body.disposition ?? "",
    };
}

/** `null` when the body is not a report in either format. A batch drops what it cannot read. */
export function parseCspReports(body: unknown): RawCspReport[] | null {
    if (Array.isArray(body)) {
        return body
            .slice(0, MAX_REPORTS_PER_REQUEST)
            .map(parseReport)
            .filter((parsed) => parsed !== null);
    }

    const report = parseReport(body);
    return report ? [report] : null;
}

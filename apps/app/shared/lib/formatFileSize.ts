const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;

/** Binary multiples under the usual KB and MB labels, as the upload limit is counted. */
export function formatFileSize(bytes: number, locale: string): string {
    const inMegabytes = bytes >= BYTES_PER_MIB;
    const amount = bytes / (inMegabytes ? BYTES_PER_MIB : BYTES_PER_KIB);

    return new Intl.NumberFormat(locale, {
        style: "unit",
        unit: inMegabytes ? "megabyte" : "kilobyte",
        maximumFractionDigits: inMegabytes ? 1 : 0,
    }).format(bytes > 0 && !inMegabytes ? Math.max(1, amount) : amount);
}

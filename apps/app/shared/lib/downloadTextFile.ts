/** Built in the browser: the content exists only in this page, never on a server URL. */
export function downloadTextFile(
    filename: string,
    content: string,
    mimeType = "text/plain;charset=utf-8"
): void {
    const blob = new Blob([content], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);

    try {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        anchor.click();
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

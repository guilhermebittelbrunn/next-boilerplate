const DATA_FIELD = "data:";

const dataValueOf = (line: string) =>
    line.slice(
        line[DATA_FIELD.length] === " "
            ? DATA_FIELD.length + 1
            : DATA_FIELD.length
    );

/** Takes one line in, and answers the event it completes, if any. */
function takeLine(line: string, data: string[]): string | null {
    if (line.startsWith(DATA_FIELD)) {
        data.push(dataValueOf(line));
        return null;
    }
    if (line !== "" || data.length === 0) {
        return null;
    }
    return data.splice(0).join("\n");
}

/**
 * The `data` of each server-sent event in the stream, whatever the chunk boundaries.
 * Comments and every other field are ignored. A consumer that stops early cancels the
 * stream. Lines ending in a lone CR are not recognised.
 */
export async function* readServerSentData(
    body: ReadableStream<Uint8Array>
): AsyncGenerator<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const data: string[] = [];

    try {
        let done = false;
        while (!done) {
            const chunk = await reader.read();
            done = chunk.done;
            // The closing blank line dispatches an event the server never terminated.
            buffer += chunk.done
                ? `${decoder.decode()}\n\n`
                : decoder.decode(chunk.value, { stream: true });

            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const raw of lines) {
                const event = takeLine(
                    raw.endsWith("\r") ? raw.slice(0, -1) : raw,
                    data
                );
                if (event !== null) {
                    yield event;
                }
            }
        }
    } finally {
        // Rejects when the stream already failed, and that failure is the one to report.
        await reader.cancel().catch(() => null);
    }
}

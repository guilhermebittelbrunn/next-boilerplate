import {
    errorType,
    parseFrames,
    type StackFrame,
    stackFrames,
} from "./errorFrames";

export type ClientErrorReport = Readonly<{
    page: string;
    type: string;
    frames: StackFrame[];
}>;

const V8_FRAME_LINE = /^\s*at /m;
const GECKO_FRAME = /^(?:([^@:]*)@)?(https?:\/\/.+?):(\d+):(\d+)$/;
const QUERY_OR_FRAGMENT = /[?#]/;

const reported = new Set<string>();

/**
 * Firefox and Safari stacks carry frames only. A V8 stack starts with the error message,
 * which could look like one of their frames, so it is never read with their format.
 */
function browserFrames(error: unknown): StackFrame[] {
    if (!(error instanceof Error && typeof error.stack === "string")) {
        return [];
    }
    const { stack, message } = error;
    const isV8 =
        V8_FRAME_LINE.test(stack) ||
        Boolean(message && stack.startsWith(String(error)));
    const frames = isV8 ? stackFrames(error) : parseFrames(stack, GECKO_FRAME);

    // A frame of an inline script points at the document, whose query may hold a token.
    return frames.map((frame) => ({
        ...frame,
        filename: frame.filename.split(QUERY_OR_FRAGMENT, 1)[0],
    }));
}

/**
 * `null` when there is nothing to send: this page load already reported the same failure,
 * or the error has a `digest`, which means the server reported it.
 */
export function claimClientErrorReport(
    error: unknown
): ClientErrorReport | null {
    if ((error as { digest?: string } | null)?.digest) {
        return null;
    }
    const report = {
        page: window.location.pathname,
        type: errorType(error),
        frames: browserFrames(error),
    };
    const key = JSON.stringify([
        report.page,
        report.type,
        report.frames.at(-1),
    ]);
    if (reported.has(key)) {
        return null;
    }
    reported.add(key);
    return report;
}

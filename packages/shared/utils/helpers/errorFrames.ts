const MAX_FRAMES = 50;
const STACK_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;

export type StackFrame = {
    function?: string;
    filename: string;
    lineno: number;
    colno: number;
    in_app: boolean;
};

export function parseFrames(stack: string, pattern: RegExp): StackFrame[] {
    const frames: StackFrame[] = [];
    for (const line of stack.split("\n")) {
        const match = pattern.exec(line);
        if (!match) {
            continue;
        }
        const [, fn, filename, lineno, colno] = match;
        frames.push({
            ...(fn ? { function: fn } : {}),
            filename,
            lineno: Number(lineno),
            colno: Number(colno),
            in_app: !filename.includes("node_modules"),
        });
        if (frames.length === MAX_FRAMES) {
            break;
        }
    }

    // The collector expects the oldest call first; a stack lists the newest first.
    return frames.reverse();
}

/**
 * Only the `at …` lines are kept. The lines before them repeat the error message,
 * which can carry personal data (a document path with a uid, an address echoed by a
 * provider) and stays in the platform log instead.
 */
export function stackFrames(error: unknown): StackFrame[] {
    const stack = error instanceof Error ? error.stack : undefined;
    return typeof stack === "string" ? parseFrames(stack, STACK_FRAME) : [];
}

export function errorType(error: unknown): string {
    if (error instanceof Error) {
        return error.name || "Error";
    }
    return "NonError";
}

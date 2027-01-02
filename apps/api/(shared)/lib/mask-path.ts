const MAX_PATH_LENGTH = 200;

/**
 * Lowercase words and short numbers, joined by hyphens. Anything else may be an
 * identifier or a token, and is masked.
 */
const WORD_SEGMENT = /^(?:[a-z]{1,24}|\d{1,4})(?:-(?:[a-z]{1,24}|\d{1,4}))*$/;

export function maskPath(pathname: string): string {
    return pathname
        .split("/")
        .map((segment) =>
            segment === "" || WORD_SEGMENT.test(segment) ? segment : "*"
        )
        .join("/")
        .slice(0, MAX_PATH_LENGTH);
}

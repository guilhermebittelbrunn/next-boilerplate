import type { ClientErrorInput } from "@repo/shared/utils/helpers/errorCollector";
import type { RawClientError } from "../validation/client-error.schema";
import { maskPath } from "./mask-path";

const ASSET_MARKER = "/_next/static/";
const MAX_FILENAME_LENGTH = 200;
const ERROR_TYPE = /^[A-Za-z_$][\w$.]{0,63}$/;
const FUNCTION_NAME = /^[\w$.<>/* [\]-]{1,120}$/;
const QUERY_OR_FRAGMENT = /[?#]/;

/**
 * Keeps only the built asset path, which drops the origin, the query, extension scripts
 * and frames that point at the document itself.
 */
function assetPath(filename: string): string | null {
    const pathname = URL.parse(filename)?.pathname ?? "";
    const start = pathname.indexOf(ASSET_MARKER);
    return start === -1
        ? null
        : pathname.slice(start, start + MAX_FILENAME_LENGTH);
}

/** The report comes from anyone: every text is cut or dropped before it is logged or sent. */
export function toClientError(report: RawClientError): ClientErrorInput {
    return {
        app: report.app,
        page: maskPath(report.page.split(QUERY_OR_FRAGMENT, 1)[0]),
        type: ERROR_TYPE.test(report.type) ? report.type : "Error",
        frames: report.frames.flatMap((frame) => {
            const filename = assetPath(frame.filename);
            if (!filename) {
                return [];
            }
            const name = frame.function;
            return [
                {
                    ...(name && FUNCTION_NAME.test(name)
                        ? { function: name }
                        : {}),
                    filename,
                    lineno: frame.lineno,
                    colno: frame.colno,
                    in_app: true,
                },
            ];
        }),
    };
}

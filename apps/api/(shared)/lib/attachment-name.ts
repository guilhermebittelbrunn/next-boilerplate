import {
    ATTACHMENT_FORMATS,
    type AttachmentContentType,
} from "@repo/shared/utils/helpers/attachmentPolicy";

const NAME_MAX = 255;
const HEX_RADIX = 16;
const PATH_SEPARATORS_RE = /[/\\]/g;
/** Controls (CR and LF among them), lone surrogates and the marks that reorder a name. */
const UNSAFE_CHARACTERS_RE =
    /[\p{Cc}\p{Cs}\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;
const EXTENSION_RE = /\.([a-z0-9]+)$/i;

/** Cuts by UTF-16 units without leaving half of a surrogate pair behind. */
const truncate = (value: string, max: number): string => {
    let out = "";
    for (const character of value) {
        if (out.length + character.length > max) {
            break;
        }
        out += character;
    }
    return out;
};

/**
 * `null` when nothing readable is left. A name whose extension does not match the real
 * type gains the right one, so the download never claims to be something else.
 */
export function sanitizeAttachmentName(
    raw: string,
    contentType: AttachmentContentType
): string | null {
    const cleaned = raw
        .normalize("NFC")
        .replace(PATH_SEPARATORS_RE, "_")
        .replace(UNSAFE_CHARACTERS_RE, "")
        .trim();
    if (!cleaned) {
        return null;
    }

    const extensions: readonly string[] =
        ATTACHMENT_FORMATS[contentType].extensions;
    const current = cleaned.match(EXTENSION_RE)?.[1];
    const matches = current && extensions.includes(current.toLowerCase());
    const suffix = matches ? `.${current}` : `.${extensions[0]}`;
    const stem = matches ? cleaned.slice(0, -suffix.length) : cleaned;

    return `${truncate(stem, NAME_MAX - suffix.length)}${suffix}`;
}

const NOT_QUOTABLE_RE = /[^\x20-\x7E]|["\\%]/g;
/** `encodeURIComponent` leaves these, and RFC 5987 does not allow them unencoded. */
const RFC_5987_LEFTOVERS_RE = /['()*]/g;

const percentEncode = (character: string): string =>
    `%${character.charCodeAt(0).toString(HEX_RADIX).toUpperCase()}`;

export function attachmentDisposition(name: string): string {
    const ascii = name.replace(NOT_QUOTABLE_RE, "_");
    const encoded = encodeURIComponent(name).replace(
        RFC_5987_LEFTOVERS_RE,
        percentEncode
    );
    return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

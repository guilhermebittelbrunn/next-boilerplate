const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;
const MAX_SIZE_MIB = 20;
const MAX_FILES = 10;

/** The formats the server knows how to verify; a new one needs its own check there first. */
export const ATTACHMENT_FORMATS = {
    "application/pdf": { label: "PDF", extensions: ["pdf"] },
    "image/jpeg": { label: "JPG", extensions: ["jpg", "jpeg"] },
    "image/png": { label: "PNG", extensions: ["png"] },
    "image/webp": { label: "WebP", extensions: ["webp"] },
} as const;

export type AttachmentContentType = keyof typeof ATTACHMENT_FORMATS;

type AttachmentPolicy = {
    types: readonly AttachmentContentType[];
    maxSizeMiB: number;
    maxFiles: number;
};

/** What a fork changes: the API, the field and its copy all read from here. */
export const attachmentPolicy: AttachmentPolicy = {
    types: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    maxSizeMiB: MAX_SIZE_MIB,
    maxFiles: MAX_FILES,
};

export const attachmentMaxBytes = (): number =>
    attachmentPolicy.maxSizeMiB * BYTES_PER_MIB;

export const isAttachmentType = (
    value: string
): value is AttachmentContentType =>
    (attachmentPolicy.types as readonly string[]).includes(value);

import { randomUUID } from "node:crypto";
import type { AttachmentDTO } from "@repo/sdk/src/types";
import {
    attachmentMaxBytes,
    isAttachmentType,
} from "@repo/shared/utils/helpers/attachmentPolicy";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import {
    sniffImageType,
    stripImageMetadataOrNull,
} from "@/(shared)/validation/file.schema";
import { sanitizeAttachmentName } from "./attachment-name";
import {
    ATTACHMENT_PENDING_SUFFIX,
    copyObject,
    createObject,
    deleteObjectQuietly,
    findObject,
    type ObjectInfo,
    organizationOwnerSegment,
    ownerPrefix,
    readObject,
} from "./storage";

const PDF_MAGIC = "%PDF-";
/** Enough for every signature checked here: WebP needs twelve bytes. */
const LAST_SNIFFED_BYTE = 11;

const attachmentPath = (organizationId: string, id: string): string =>
    `${ownerPrefix(organizationOwnerSegment(organizationId))}attachments/${id}`;

/** Where the browser writes; the policy keeps working there after the check. */
const rawPath = (organizationId: string, id: string): string =>
    `${attachmentPath(organizationId, id)}.raw${ATTACHMENT_PENDING_SUFFIX}`;

/** Written by the API only, so nothing the browser does can change what was checked. */
const checkedPath = (organizationId: string, id: string): string =>
    `${attachmentPath(organizationId, id)}.checked${ATTACHMENT_PENDING_SUFFIX}`;

export const newAttachmentUpload = (
    organizationId: string
): { id: string; path: string } => {
    const id = randomUUID();
    return { id, path: rawPath(organizationId, id) };
};

export const definitiveAttachmentPath = attachmentPath;

const refusal = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

export const storageNotConfigured = (): Response =>
    refusal("STORAGE_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);

export const attachmentUploadFailed = (): Response =>
    refusal("ATTACHMENT_UPLOAD_FAILED", HTTP_STATUS.SERVICE_UNAVAILABLE);

export const attachmentNotFound = (): Response =>
    refusal("ATTACHMENT_NOT_FOUND", HTTP_STATUS.NOT_FOUND);

export const attachmentTypeNotAllowed = (): Response =>
    refusal("ATTACHMENT_TYPE_NOT_ALLOWED", HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE);

export const attachmentTooLarge = (): Response =>
    refusal("ATTACHMENT_TOO_LARGE", HTTP_STATUS.PAYLOAD_TOO_LARGE);

export const attachmentLimitReached = (): Response =>
    refusal("ATTACHMENT_LIMIT_REACHED", HTTP_STATUS.BAD_REQUEST);

type Outcome<T> = { ok: true; value: T } | { ok: false; response: Response };

const refused = (response: Response) => ({ ok: false as const, response });

/** Read back from the stored object, never from the request. */
const describeStored = (id: string, info: ObjectInfo): AttachmentDTO => ({
    id,
    name: decodeURIComponent(info.metadata.name ?? ""),
    contentType: info.contentType,
    size: info.size,
});

async function verifyUpload(
    organizationId: string,
    id: string,
    rawName: string
): Promise<Outcome<AttachmentDTO>> {
    const source = rawPath(organizationId, id);
    const target = checkedPath(organizationId, id);
    const raw = await findObject(source);

    if (!raw) {
        const checked = await findObject(target);
        return checked
            ? { ok: true, value: describeStored(id, checked) }
            : refused(attachmentNotFound());
    }

    const discardRaw = async (response: Response) => {
        await deleteObjectQuietly(source);
        return refused(response);
    };

    if (raw.size > attachmentMaxBytes()) {
        return discardRaw(attachmentTooLarge());
    }
    if (raw.size === 0) {
        return discardRaw(attachmentTypeNotAllowed());
    }

    const { generation } = raw;
    const head = await readObject(source, {
        generation,
        end: LAST_SNIFFED_BYTE,
    });
    const type = head.toString("latin1").startsWith(PDF_MAGIC)
        ? "application/pdf"
        : sniffImageType(head);
    if (!(type && type === raw.contentType && isAttachmentType(type))) {
        return discardRaw(attachmentTypeNotAllowed());
    }

    const name = sanitizeAttachmentName(rawName, type);
    if (!name) {
        return refused(refusal("VALIDATION_FAILED", HTTP_STATUS.BAD_REQUEST));
    }
    const stored = {
        contentType: type,
        metadata: { name: encodeURIComponent(name) },
    };

    // A PDF goes object to object, so its content never passes through the function.
    if (type === "application/pdf") {
        await copyObject(source, target, { generation, ...stored });
    } else {
        const body = await readObject(source, { generation });
        const clean = stripImageMetadataOrNull(body, type);
        if (!clean) {
            return discardRaw(attachmentTypeNotAllowed());
        }
        await createObject(target, clean, stored);
    }

    const checked = await findObject(target);
    if (!checked) {
        return refused(attachmentUploadFailed());
    }
    await deleteObjectQuietly(source);
    return { ok: true, value: describeStored(id, checked) };
}

export async function confirmAttachment(
    organizationId: string,
    id: string,
    rawName: string
): Promise<Outcome<AttachmentDTO>> {
    try {
        return await verifyUpload(organizationId, id, rawName);
    } catch {
        logEvent("storage", "attachment-confirm-failed", { id });
        return refused(attachmentUploadFailed());
    }
}

const discard = (paths: string[]): Promise<unknown> =>
    Promise.all(paths.map((path) => deleteObjectQuietly(path)));

export async function discardAttachments(
    organizationId: string,
    ids: string[]
): Promise<void> {
    await discard(ids.map((id) => attachmentPath(organizationId, id)));
}

export async function discardCheckedAttachments(
    organizationId: string,
    ids: string[]
): Promise<void> {
    await discard(ids.map((id) => checkedPath(organizationId, id)));
}

export type PromotedAttachments = {
    attachments: AttachmentDTO[];
    /** Only what this call created, which is what a refused save may delete. */
    createdIds: string[];
};

/**
 * Copies checked uploads to their definitive path, all or nothing. Every id is looked up
 * before the first copy, so an expired one leaves the bucket as it was.
 */
export async function promoteAttachments(
    organizationId: string,
    ids: string[]
): Promise<Outcome<PromotedAttachments>> {
    const attachments: AttachmentDTO[] = [];
    const createdIds: string[] = [];

    try {
        const sources = await Promise.all(
            ids.map(async (id) => ({
                id,
                info: await findObject(checkedPath(organizationId, id)),
            }))
        );
        if (sources.some(({ info }) => !info)) {
            return refused(
                refusal("ATTACHMENT_INVALID", HTTP_STATUS.BAD_REQUEST)
            );
        }

        for (const { id, info } of sources as {
            id: string;
            info: ObjectInfo;
        }[]) {
            const target = attachmentPath(organizationId, id);
            const created = await copyObject(
                checkedPath(organizationId, id),
                target,
                {
                    generation: info.generation,
                    contentType: info.contentType,
                    metadata: info.metadata,
                }
            );
            if (created) {
                createdIds.push(id);
                attachments.push(describeStored(id, info));
                continue;
            }
            // Gone again when another request undid its own copy in between: a save now
            // would list a file the bucket does not have.
            const existing = await findObject(target);
            if (!existing) {
                throw new Error("attachment copy vanished");
            }
            attachments.push(describeStored(id, existing));
        }
    } catch {
        logEvent("storage", "attachment-promote-failed", {
            count: ids.length,
        });
        await discardAttachments(organizationId, createdIds);
        return refused(attachmentUploadFailed());
    }

    return { ok: true, value: { attachments, createdIds } };
}

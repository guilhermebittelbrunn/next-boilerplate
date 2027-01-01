import type { EntityDTO } from "@repo/sdk/src/types";
import { attachmentPolicy } from "@repo/shared/utils/helpers/attachmentPolicy";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import {
    attachmentLimitReached,
    discardAttachments,
    discardCheckedAttachments,
    promoteAttachments,
    storageNotConfigured,
} from "@/(shared)/lib/attachments";
import {
    isAttachablePhoto,
    isReplaceablePhoto,
    normalizePhotoReference,
    withPhotoUrl,
} from "@/(shared)/lib/entity-photo";
import { omitUndefined } from "@/(shared)/lib/omit-undefined";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import {
    deleteObjectQuietly,
    isStorageConfigured,
} from "@/(shared)/lib/storage";
import {
    type AttachmentUpdate,
    entityRepository,
} from "@/(shared)/repositories/entity.repository";
import {
    parseUpdateEntity,
    type UpdateEntityInput,
} from "@/(shared)/validation/entity.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

const notFound = () =>
    Response.json(
        { error: { code: "ENTITY_NOT_FOUND" } },
        { status: HTTP_STATUS.NOT_FOUND }
    );

const recordChanged = () =>
    Response.json(
        { error: { code: "RECORD_CHANGED" } },
        { status: HTTP_STATUS.CONFLICT }
    );

type SaveOutcome =
    | { ok: true; previousPhoto: string | null | undefined }
    | { ok: false; response: Response };

const refused = (response: Response): SaveOutcome => ({ ok: false, response });

/** `previousPhoto` is the one the write replaced, read by the write itself when it can. */
async function saveWithAttachments(
    existing: EntityDTO,
    fields: AttachmentUpdate["fields"],
    changes: NonNullable<UpdateEntityInput["attachments"]>,
    expectedUpdatedAt: string | undefined
): Promise<SaveOutcome> {
    if (!isStorageConfigured()) {
        return refused(storageNotConfigured());
    }

    const { id, organizationId } = existing;
    const removeIds = [...new Set(changes.remove ?? [])];
    const requestedIds = [...new Set(changes.add ?? [])];
    // A removal wins over an addition, and what the record already has is left alone.
    const addIds = requestedIds.filter(
        (addId) =>
            !(
                removeIds.includes(addId) ||
                existing.attachments.some((item) => item.id === addId)
            )
    );
    const kept = existing.attachments.filter(
        (item) => !removeIds.includes(item.id)
    );
    const total = kept.length + addIds.length;
    if (
        total > attachmentPolicy.maxFiles &&
        total > existing.attachments.length
    ) {
        return refused(attachmentLimitReached());
    }

    const promoted = await promoteAttachments(organizationId, addIds);
    if (!promoted.ok) {
        return refused(promoted.response);
    }
    const { attachments, createdIds } = promoted.value;

    // A write whose outcome is unknown keeps its files: the record may hold them.
    const result = await entityRepository
        .updateWithAttachments({
            id,
            organizationId,
            fields,
            add: attachments,
            removeIds,
            maxFiles: attachmentPolicy.maxFiles,
            expectedUpdatedAt,
        })
        .catch((error: unknown) => {
            logEvent("storage", "attachment-link-unknown", { id });
            throw error;
        });

    if (result.status === "changed") {
        // A double submit can promote a file the first request has since linked.
        await discardAttachments(
            organizationId,
            createdIds.filter((fileId) => !result.linkedIds.includes(fileId))
        );
        return refused(recordChanged());
    }
    if (result.status !== "updated") {
        await discardAttachments(organizationId, createdIds);
        return refused(
            result.status === "not-found"
                ? notFound()
                : attachmentLimitReached()
        );
    }

    await discardCheckedAttachments(organizationId, requestedIds);
    await discardAttachments(
        organizationId,
        result.removed.map((item) => item.id)
    );
    return { ok: true, previousPhoto: result.previousPhoto };
}

async function saveRecord(
    existing: EntityDTO,
    fields: AttachmentUpdate["fields"],
    expectedUpdatedAt: string | undefined
): Promise<SaveOutcome> {
    const { id, organizationId } = existing;
    if (expectedUpdatedAt === undefined) {
        await entityRepository.update({ id, ...fields });
        return { ok: true, previousPhoto: existing.photo };
    }

    const result = await entityRepository.updateIfUnchanged(
        { id, ...fields },
        expectedUpdatedAt,
        (current) => current.organizationId === organizationId
    );
    if (result.status !== "updated") {
        return refused(
            result.status === "not-found" ? notFound() : recordChanged()
        );
    }
    return { ok: true, previousPhoto: result.previous.photo };
}

export const GET = requireOrganizationApi<RouteIdParamsContext>(
    async (_req, ctx) => {
        const id = await resolveIdFromContext(ctx);
        const row = await entityRepository.findInOrganization(
            id,
            ctx.organization.organizationId
        );

        if (!row) {
            return notFound();
        }

        return Response.json({ data: await withPhotoUrl(row) });
    }
);

export const PUT = requireOrganizationApi<RouteIdParamsContext>(
    async (req, ctx) => {
        const id = await resolveIdFromContext(ctx);
        const existing = await entityRepository.findInOrganization(
            id,
            ctx.organization.organizationId
        );

        if (!existing) {
            return notFound();
        }

        const parsedBody = await parseRequestJson(req);
        if (!parsedBody.ok) {
            return parsedBody.response;
        }

        const parsed = parseUpdateEntity(parsedBody.value);
        if (!parsed.ok) {
            return parsed.response;
        }

        const {
            attachments: changes,
            expectedUpdatedAt,
            ...patch
        } = omitUndefined(parsed.value);

        if (patch.photo !== undefined) {
            patch.photo = normalizePhotoReference(patch.photo);

            // A client may send the current photo back without having touched it, so
            // the value already on the record is accepted as it is: a member editing
            // someone else's record must not be refused over it. Any other value has
            // to be an object of the organization, or an image on an allowed host.
            if (
                patch.photo &&
                patch.photo !== existing.photo &&
                !isAttachablePhoto(patch.photo, ctx.organization.organizationId)
            ) {
                return Response.json(
                    { error: { code: "ENTITY_PHOTO_INVALID" } },
                    { status: HTTP_STATUS.BAD_REQUEST }
                );
            }
        }

        const saved =
            changes?.add?.length || changes?.remove?.length
                ? await saveWithAttachments(
                      existing,
                      patch,
                      changes,
                      expectedUpdatedAt
                  )
                : await saveRecord(existing, patch, expectedUpdatedAt);
        if (!saved.ok) {
            return saved.response;
        }

        const { previousPhoto } = saved;
        if (
            patch.photo !== undefined &&
            previousPhoto &&
            previousPhoto !== patch.photo &&
            isReplaceablePhoto(previousPhoto, {
                organizationId: ctx.organization.organizationId,
                actorId: ctx.subjectProfile.id,
                authorId: existing.userId,
            })
        ) {
            // Deleted only after the write lands: while it fails, the old object is
            // still the valid one.
            await deleteObjectQuietly(previousPhoto);
        }

        return Response.json({ data: { id } });
    }
);

export const DELETE = requireOrganizationApi<RouteIdParamsContext>(
    async (_req, ctx) => {
        const id = await resolveIdFromContext(ctx);
        const existing = await entityRepository.findInOrganization(
            id,
            ctx.organization.organizationId
        );

        if (!existing) {
            return notFound();
        }

        await entityRepository.delete(id);

        return new Response(null, { status: 204 });
    }
);

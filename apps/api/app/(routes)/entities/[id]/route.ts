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

/** `null` once the record and its attachment list are written. */
async function saveWithAttachments(
    existing: EntityDTO,
    fields: AttachmentUpdate["fields"],
    changes: NonNullable<UpdateEntityInput["attachments"]>
): Promise<Response | null> {
    if (!isStorageConfigured()) {
        return storageNotConfigured();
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
        return attachmentLimitReached();
    }

    const promoted = await promoteAttachments(organizationId, addIds);
    if (!promoted.ok) {
        return promoted.response;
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
        })
        .catch((error: unknown) => {
            logEvent("storage", "attachment-link-unknown", { id });
            throw error;
        });

    if (result.status !== "updated") {
        await discardAttachments(organizationId, createdIds);
        return result.status === "not-found"
            ? notFound()
            : attachmentLimitReached();
    }

    await discardCheckedAttachments(organizationId, requestedIds);
    await discardAttachments(
        organizationId,
        result.removed.map((item) => item.id)
    );
    return null;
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

        const { attachments: changes, ...patch } = omitUndefined(parsed.value);

        if (patch.photo !== undefined) {
            patch.photo = normalizePhotoReference(patch.photo);

            // The edit form sends the current photo back on every save, so the value
            // already on the record is accepted as it is: a member editing someone
            // else's record must not be refused over a photo they never touched. Any
            // other value has to be an object of the organization, or an image on an
            // allowed host.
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

        if (changes?.add?.length || changes?.remove?.length) {
            const refusal = await saveWithAttachments(existing, patch, changes);
            if (refusal) {
                return refusal;
            }
        } else {
            await entityRepository.update({ id, ...patch });
        }

        const previousPhoto = existing.photo;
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

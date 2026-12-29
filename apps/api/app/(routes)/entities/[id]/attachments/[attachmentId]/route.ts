import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { attachmentDisposition } from "@/(shared)/lib/attachment-name";
import {
    attachmentNotFound,
    attachmentUploadFailed,
    definitiveAttachmentPath,
    storageNotConfigured,
} from "@/(shared)/lib/attachments";
import {
    type EntityAttachmentParamsContext,
    resolveAttachmentParamsFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { isStorageConfigured, signDownloadUrl } from "@/(shared)/lib/storage";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const GET = requireOrganizationApi<EntityAttachmentParamsContext>(
    async (_req, ctx) => {
        if (!isStorageConfigured()) {
            return storageNotConfigured();
        }

        const { id, attachmentId } =
            await resolveAttachmentParamsFromContext(ctx);
        const { organizationId } = ctx.organization;
        const entity = await entityRepository.findInOrganization(
            id,
            organizationId
        );
        if (!entity) {
            return Response.json(
                { error: { code: "ENTITY_NOT_FOUND" } },
                { status: HTTP_STATUS.NOT_FOUND }
            );
        }

        const attachment = entity.attachments.find(
            (item) => item.id === attachmentId
        );
        if (!attachment) {
            return attachmentNotFound();
        }

        try {
            const link = await signDownloadUrl(
                definitiveAttachmentPath(organizationId, attachment.id),
                {
                    contentType: attachment.contentType,
                    disposition: attachmentDisposition(attachment.name),
                }
            );
            return Response.json({ data: link });
        } catch {
            logEvent("storage", "sign-url-failed", {
                resource: "entity-attachment",
            });
            return attachmentUploadFailed();
        }
    }
);

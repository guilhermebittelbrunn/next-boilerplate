import {
    attachmentMaxBytes,
    isAttachmentType,
} from "@repo/shared/utils/helpers/attachmentPolicy";
import { logEvent } from "@repo/shared/utils/helpers/log";
import {
    attachmentTooLarge,
    attachmentTypeNotAllowed,
    attachmentUploadFailed,
    newAttachmentUpload,
    storageNotConfigured,
} from "@/(shared)/lib/attachments";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { isStorageConfigured, signUploadPolicy } from "@/(shared)/lib/storage";
import { parseAttachmentUpload } from "@/(shared)/validation/attachment.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

const STATUS_CREATED = 201;

export const POST = requireOrganizationApi(async (req, ctx) => {
    if (!isStorageConfigured()) {
        return storageNotConfigured();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseAttachmentUpload(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { contentType, size } = parsed.value;
    if (!isAttachmentType(contentType)) {
        return attachmentTypeNotAllowed();
    }
    // The declared size only brings the refusal forward; the policy is what holds it.
    if (size > attachmentMaxBytes()) {
        return attachmentTooLarge();
    }

    const { id, path } = newAttachmentUpload(ctx.organization.organizationId);
    try {
        const ticket = await signUploadPolicy(path, {
            contentType,
            maxBytes: attachmentMaxBytes(),
        });
        return Response.json(
            { data: { id, ...ticket } },
            { status: STATUS_CREATED }
        );
    } catch {
        logEvent("storage", "attachment-sign-failed", { id });
        return attachmentUploadFailed();
    }
});

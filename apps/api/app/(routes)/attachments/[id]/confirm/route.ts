import {
    attachmentNotFound,
    confirmAttachment,
    storageNotConfigured,
} from "@/(shared)/lib/attachments";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { isStorageConfigured } from "@/(shared)/lib/storage";
import {
    ATTACHMENT_ID_RE,
    parseAttachmentConfirm,
} from "@/(shared)/validation/attachment.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

/** An image is downloaded, cleaned and written back within the one request. */
export const maxDuration = 60;

export const POST = requireOrganizationApi<RouteIdParamsContext>(
    async (req, ctx) => {
        if (!isStorageConfigured()) {
            return storageNotConfigured();
        }

        const id = await resolveIdFromContext(ctx);
        // The id becomes part of an object path, so only the shape we issue gets there.
        if (!ATTACHMENT_ID_RE.test(id)) {
            return attachmentNotFound();
        }

        const parsedBody = await parseRequestJson(req);
        if (!parsedBody.ok) {
            return parsedBody.response;
        }
        const parsed = parseAttachmentConfirm(parsedBody.value);
        if (!parsed.ok) {
            return parsed.response;
        }

        const confirmed = await confirmAttachment(
            ctx.organization.organizationId,
            id,
            parsed.value.name
        );
        return confirmed.ok
            ? Response.json({ data: confirmed.value })
            : confirmed.response;
    }
);

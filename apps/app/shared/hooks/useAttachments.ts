"use client";

import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import { AttachmentUploadError } from "@repo/sdk/src/actions/attachment/action";
import type { AttachmentDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useCallback } from "react";
import { apiClient } from "@/shared/lib/client";

const BUCKET_UNREACHABLE_HINT =
    "[attachments] bucket unreachable: check the bucket CORS configuration for this origin";

type BucketCopy = { blocked: string; refused: string };

/**
 * A link click keeps the page: `location.assign` or `<a download>` would raise the
 * unsaved-changes prompt over a dirty form.
 */
const openDownload = (url: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
};

export function useAttachments(copy: BucketCopy) {
    const { locale } = getDictionary();
    const { errorAlert } = useAlert();

    const uploadAttachment = useCallback(
        async (
            file: File,
            options: {
                contentType: string;
                signal: AbortSignal;
                onProgress: (percent: number) => void;
            }
        ): Promise<AttachmentDTO> => {
            try {
                return await apiClient.attachment.upload(file, options);
            } catch (error) {
                if (options.signal.aborted) {
                    throw error;
                }
                if (error instanceof AttachmentUploadError) {
                    // The browser reports a missing CORS rule and a dropped
                    // connection alike.
                    if (error.reason === "network") {
                        console.error(BUCKET_UNREACHABLE_HINT);
                        throw new Error(copy.blocked);
                    }
                    throw new Error(copy.refused);
                }
                throw new Error(
                    handleClientError(new FormattedError(error, locale))
                );
            }
        },
        [copy.blocked, copy.refused, locale]
    );

    const downloadAttachment = useCallback(
        async (entityId: string, item: { id: string }) => {
            try {
                const { url } = await apiClient.entity.attachmentLink(
                    entityId,
                    item.id
                );
                openDownload(url);
            } catch (error) {
                errorAlert(
                    handleClientError(new FormattedError(error, locale))
                );
            }
        },
        [errorAlert, locale]
    );

    return { uploadAttachment, downloadAttachment };
}

export type AttachmentDTO = {
    id: string;
    name: string;
    contentType: string;
    size: number;
};

export type AttachmentUploadRequest = { contentType: string; size: number };

export type AttachmentUploadTicketDTO = {
    id: string;
    url: string;
    /** Every field goes into the form before the file, exactly as received. */
    fields: Record<string, string>;
    expiresAt: string;
};

export type AttachmentLinkDTO = { url: string; expiresAt: string };

/** Ids only, as a delta, so two people editing the same record do not undo each other. */
export type AttachmentChanges = { add?: string[]; remove?: string[] };

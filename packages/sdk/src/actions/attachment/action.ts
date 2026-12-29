import axios from "axios";
import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    AttachmentDTO,
    AttachmentUploadRequest,
    AttachmentUploadTicketDTO,
} from "../../types";

const PERCENT = 100;

export type AttachmentUploadFailure = "network" | "refused";

/** The bucket answers outside the API, so its refusals carry no `error.code`. */
export class AttachmentUploadError extends Error {
    readonly reason: AttachmentUploadFailure;

    constructor(reason: AttachmentUploadFailure) {
        super(`attachment upload failed: ${reason}`);
        this.name = "AttachmentUploadError";
        this.reason = reason;
    }
}

export type UploadAttachmentOptions = {
    contentType: string;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
};

// Kept apart from the API client: its headers carry the session token, which must never
// reach another host.
const bucketClient = axios.create();

export default class AttachmentActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    /** Authorizes, sends the bytes straight to the bucket and has the API verify them. */
    async upload(
        file: File,
        options: UploadAttachmentOptions
    ): Promise<AttachmentDTO> {
        const ticket = await this.authorize(
            { contentType: options.contentType, size: file.size },
            options.signal
        );
        await this.sendToBucket(ticket, file, options);
        return await this.confirm(ticket.id, file.name, options.signal);
    }

    private async authorize(
        body: AttachmentUploadRequest,
        signal?: AbortSignal
    ): Promise<AttachmentUploadTicketDTO> {
        const { data } = await this.client.request<
            Response<AttachmentUploadTicketDTO>
        >({ url: "/attachments", method: "POST", data: body, signal });

        return data.data;
    }

    private async sendToBucket(
        ticket: AttachmentUploadTicketDTO,
        file: File,
        { onProgress, signal }: UploadAttachmentOptions
    ): Promise<void> {
        const form = new FormData();
        for (const [name, value] of Object.entries(ticket.fields)) {
            form.append(name, value);
        }
        // The bucket ignores every field that comes after the file.
        form.append("file", file);

        try {
            await bucketClient.post(ticket.url, form, {
                signal,
                onUploadProgress: (event) => {
                    if (onProgress && event.total) {
                        onProgress(
                            Math.round((event.loaded * PERCENT) / event.total)
                        );
                    }
                },
            });
        } catch (error) {
            if (axios.isCancel(error)) {
                throw error;
            }
            const answered = axios.isAxiosError(error) && error.response;
            throw new AttachmentUploadError(answered ? "refused" : "network");
        }
    }

    private async confirm(
        id: string,
        name: string,
        signal?: AbortSignal
    ): Promise<AttachmentDTO> {
        const { data } = await this.client.request<Response<AttachmentDTO>>({
            url: `/attachments/${id}/confirm`,
            method: "POST",
            data: { name },
            signal,
        });

        return data.data;
    }
}

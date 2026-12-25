import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    ActiveAnnouncementDTO,
    AnnouncementDTO,
    AnnouncementLocale,
    CreateAnnouncementRequest,
    PageDTO,
    PageQuery,
    UpdateAnnouncementRequest,
} from "../../types";

/** The panel layout waits on this read, so a slow API gives up before it holds the page. */
const ACTIVE_ANNOUNCEMENT_TIMEOUT_MS = 1000;

export default class AnnouncementActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async list(query?: PageQuery): Promise<PageDTO<AnnouncementDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<AnnouncementDTO>>
        >({
            url: "/announcements",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
            },
        });

        return data.data;
    }

    async findById(id: string): Promise<AnnouncementDTO> {
        const { data } = await this.client.request<Response<AnnouncementDTO>>({
            url: `/announcements/${id}`,
            method: "GET",
        });

        return data.data;
    }

    async create(body: CreateAnnouncementRequest): Promise<AnnouncementDTO> {
        const { data } = await this.client.request<Response<AnnouncementDTO>>({
            url: "/announcements",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async update(
        id: string,
        body: UpdateAnnouncementRequest
    ): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/announcements/${id}`,
            method: "PUT",
            data: body,
        });

        return data.data;
    }

    async end(id: string): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/announcements/${id}/end`,
            method: "POST",
        });

        return data.data;
    }

    async active(
        locale?: AnnouncementLocale
    ): Promise<ActiveAnnouncementDTO | null> {
        const { data } = await this.client.request<
            Response<ActiveAnnouncementDTO | null>
        >({
            url: "/announcements/active",
            method: "GET",
            params: locale ? { locale } : {},
            timeout: ACTIVE_ANNOUNCEMENT_TIMEOUT_MS,
        });

        return data.data;
    }
}

import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    CreateFeedbackRequest,
    FeedbackListItemDTO,
    FeedbackListQuery,
    PageDTO,
    PageQuery,
    UpdateFeedbackStatusRequest,
} from "../../types";

export default class FeedbackActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async create(body: CreateFeedbackRequest): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: "/feedback",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async list(
        query?: PageQuery & FeedbackListQuery
    ): Promise<PageDTO<FeedbackListItemDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<FeedbackListItemDTO>>
        >({
            url: "/feedback",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
                ...(query?.status ? { status: query.status } : {}),
            },
        });

        return data.data;
    }

    async updateStatus({
        id,
        status,
    }: UpdateFeedbackStatusRequest): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/feedback/${encodeURIComponent(id)}`,
            method: "PUT",
            data: { status },
        });

        return data.data;
    }
}

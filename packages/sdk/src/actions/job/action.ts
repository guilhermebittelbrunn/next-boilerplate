import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type { FailedJobDTO, PageDTO, PageQuery } from "../../types";

export default class JobActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async listFailed(query?: PageQuery): Promise<PageDTO<FailedJobDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<FailedJobDTO>>
        >({
            url: "/jobs/failed",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
            },
        });

        return data.data;
    }

    async retry(id: string): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/jobs/${encodeURIComponent(id)}/retry`,
            method: "POST",
        });

        return data.data;
    }
}

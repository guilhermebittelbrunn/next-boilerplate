import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    FeatureFlagDecisionsDTO,
    FeatureFlagDTO,
    FeatureFlagExampleDTO,
    FeatureFlagKey,
    UpdateFeatureFlagRequest,
} from "../../types";

export default class FeatureFlagActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async list(): Promise<FeatureFlagDTO[]> {
        const { data } = await this.client.request<Response<FeatureFlagDTO[]>>({
            url: "/feature-flags",
            method: "GET",
        });

        return data.data;
    }

    async update(
        key: FeatureFlagKey,
        body: UpdateFeatureFlagRequest
    ): Promise<FeatureFlagDTO> {
        const { data } = await this.client.request<Response<FeatureFlagDTO>>({
            url: `/feature-flags/${encodeURIComponent(key)}`,
            method: "PUT",
            data: body,
        });

        return data.data;
    }

    async decisions(): Promise<FeatureFlagDecisionsDTO> {
        const { data } = await this.client.request<
            Response<FeatureFlagDecisionsDTO>
        >({
            url: "/feature-flags/decisions",
            method: "GET",
        });

        return data.data;
    }

    async example(): Promise<FeatureFlagExampleDTO> {
        const { data } = await this.client.request<
            Response<FeatureFlagExampleDTO>
        >({
            url: "/feature-flags/example",
            method: "GET",
        });

        return data.data;
    }
}

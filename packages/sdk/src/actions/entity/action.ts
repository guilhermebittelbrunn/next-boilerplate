import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    AttachmentLinkDTO,
    BulkEntityRequest,
    BulkEntityResultDTO,
    BulkEntityStatusRequest,
    CreateEntityRequest,
    EntityDTO,
    EntitySummaryDTO,
    EntityUsageDTO,
    ImportEntitiesRequest,
    ImportEntitiesResultDTO,
    PageDTO,
    PageQuery,
    SearchablePageQuery,
    UpdateEntityRequest,
} from "../../types";

export default class EntityActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async list(query?: SearchablePageQuery): Promise<PageDTO<EntityDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<EntityDTO>>
        >({
            url: "/entities",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
                ...(query?.search ? { search: query.search } : {}),
            },
        });

        return data.data;
    }

    async summary(): Promise<EntitySummaryDTO> {
        const { data } = await this.client.request<Response<EntitySummaryDTO>>({
            url: "/entities/summary",
            method: "GET",
        });

        return data.data;
    }

    async usage(): Promise<EntityUsageDTO> {
        const { data } = await this.client.request<Response<EntityUsageDTO>>({
            url: "/entities/usage",
            method: "GET",
        });

        return data.data;
    }

    async importBatch(
        body: ImportEntitiesRequest
    ): Promise<ImportEntitiesResultDTO> {
        const { data } = await this.client.request<
            Response<ImportEntitiesResultDTO>
        >({
            url: "/entities/import",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** Same records as `list`, without photo URLs. */
    async exportPage(query?: PageQuery): Promise<PageDTO<EntityDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<EntityDTO>>
        >({
            url: "/entities/export",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
            },
        });

        return data.data;
    }

    async findById(id: string): Promise<EntityDTO> {
        const { data } = await this.client.request<Response<EntityDTO>>({
            url: `/entities/${id}`,
            method: "GET",
        });

        return data.data;
    }

    async attachmentLink(
        entityId: string,
        attachmentId: string
    ): Promise<AttachmentLinkDTO> {
        const { data } = await this.client.request<Response<AttachmentLinkDTO>>(
            {
                url: `/entities/${entityId}/attachments/${attachmentId}`,
                method: "GET",
            }
        );

        return data.data;
    }

    async create(body: CreateEntityRequest): Promise<EntityDTO> {
        const { data } = await this.client.request<Response<EntityDTO>>({
            url: "/entities",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async update(
        id: string,
        body: UpdateEntityRequest
    ): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/entities/${id}`,
            method: "PUT",
            data: body,
        });

        return data.data;
    }

    async restore(id: string): Promise<{ id: string }> {
        const { data } = await this.client.request<Response<{ id: string }>>({
            url: `/entities/${id}/restore`,
            method: "POST",
        });

        return data.data;
    }

    async delete(id: string): Promise<void> {
        await this.client.request<void>({
            url: `/entities/${id}`,
            method: "DELETE",
        });
    }

    deleteBulk(ids: string[]): Promise<BulkEntityResultDTO> {
        return this.postBulk("delete", { ids });
    }

    restoreBulk(ids: string[]): Promise<BulkEntityResultDTO> {
        return this.postBulk("restore", { ids });
    }

    updateStatusBulk(
        ids: string[],
        enabled: boolean
    ): Promise<BulkEntityResultDTO> {
        return this.postBulk("status", { ids, enabled });
    }

    private async postBulk(
        operation: "delete" | "restore" | "status",
        body: BulkEntityRequest | BulkEntityStatusRequest
    ): Promise<BulkEntityResultDTO> {
        const { data } = await this.client.request<
            Response<BulkEntityResultDTO>
        >({
            url: `/entities/bulk/${operation}`,
            method: "POST",
            data: body,
        });

        return data.data;
    }
}

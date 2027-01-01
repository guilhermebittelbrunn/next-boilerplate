/** biome-ignore-all lint/style/noParameterProperties: todas as actions do SDK recebem o Client por parameter property; manter o formato uniforme entre elas. */

import type { Client } from "../../../client";
import type { Response } from "../../../client/type";
import type {
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    SignupOriginPeriod,
    SignupOriginsDTO,
    UserActivitySummaryDTO,
    UserOverviewDTO,
    UserSummaryDTO,
    UserType,
    UserWithAuthDTO,
} from "../../../types";

export default class UserActions {
    constructor(private readonly client: Client) {
        this.client = client;
    }

    /**
     * `type` narrows the listing. The API also scopes it by request context: an admin
     * operating the common panel only ever receives common users.
     */
    async list(params?: { type?: UserType }): Promise<UserWithAuthDTO[]> {
        const { data } = await this.client.request<Response<UserWithAuthDTO[]>>(
            {
                url: "/users",
                method: "GET",
                params: params?.type ? { type: params.type } : undefined,
            }
        );

        return data.data;
    }

    async summary(): Promise<UserSummaryDTO> {
        const { data } = await this.client.request<Response<UserSummaryDTO>>({
            url: "/users/summary",
            method: "GET",
        });

        return data.data;
    }

    async activitySummary(): Promise<UserActivitySummaryDTO> {
        const { data } = await this.client.request<
            Response<UserActivitySummaryDTO>
        >({
            url: "/users/activity-summary",
            method: "GET",
        });

        return data.data;
    }

    async signupOrigins(days: SignupOriginPeriod): Promise<SignupOriginsDTO> {
        const { data } = await this.client.request<Response<SignupOriginsDTO>>({
            url: "/users/signup-origins",
            method: "GET",
            params: { days },
        });

        return data.data;
    }

    async findById(id: string): Promise<UserWithAuthDTO> {
        const { data } = await this.client.request<Response<UserWithAuthDTO>>({
            url: `/users/${id}`,
            method: "GET",
        });

        return data.data;
    }

    async overview(id: string): Promise<UserOverviewDTO> {
        const { data } = await this.client.request<Response<UserOverviewDTO>>({
            url: `/users/${id}/overview`,
            method: "GET",
        });

        return data.data;
    }

    async create(body: AdminCreateUserRequest): Promise<UserWithAuthDTO> {
        const { data } = await this.client.request<Response<UserWithAuthDTO>>({
            url: "/users",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async update(body: AdminUpdateUserRequest): Promise<UserWithAuthDTO> {
        const { id, ...payload } = body;
        const { data } = await this.client.request<Response<UserWithAuthDTO>>({
            url: `/users/${id}`,
            method: "PUT",
            data: payload,
        });

        return data.data;
    }

    async delete(id: string): Promise<void> {
        await this.client.request<void>({
            url: `/users/${id}`,
            method: "DELETE",
        });
    }
}

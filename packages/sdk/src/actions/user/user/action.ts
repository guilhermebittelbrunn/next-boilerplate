/** biome-ignore-all lint/style/noParameterProperties: todas as actions do SDK recebem o Client por parameter property; manter o formato uniforme entre elas. */

import type { Client } from "../../../client";
import type { Response } from "../../../client/type";
import type {
    AcceptUserInvitationRequest,
    AcceptUserInvitationResponse,
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    CreateUserInvitationRequest,
    CreateUserInvitationResponse,
    PageDTO,
    SignupOriginPeriod,
    SignupOriginsDTO,
    UserActivitySummaryDTO,
    UserInvitationPreviewDTO,
    UserInvitationsDTO,
    UserListQuery,
    UserOverviewDTO,
    UserSummaryDTO,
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
    async list(query?: UserListQuery): Promise<PageDTO<UserWithAuthDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<UserWithAuthDTO>>
        >({
            url: "/users",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
                ...(query?.type ? { type: query.type } : {}),
                ...(query?.email ? { email: query.email } : {}),
            },
        });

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

    async listInvitations(): Promise<UserInvitationsDTO> {
        const { data } = await this.client.request<
            Response<UserInvitationsDTO>
        >({ url: "/users/invitations", method: "GET" });

        return data.data;
    }

    async invite(
        body: CreateUserInvitationRequest
    ): Promise<CreateUserInvitationResponse> {
        const { data } = await this.client.request<
            Response<CreateUserInvitationResponse>
        >({ url: "/users/invitations", method: "POST", data: body });

        return data.data;
    }

    async cancelInvitation(id: string): Promise<void> {
        await this.client.request<void>({
            url: `/users/invitations/${id}`,
            method: "DELETE",
        });
    }

    async previewInvitation(token: string): Promise<UserInvitationPreviewDTO> {
        const { data } = await this.client.request<
            Response<UserInvitationPreviewDTO>
        >({
            url: "/users/invitations/preview",
            method: "POST",
            data: { token },
        });

        return data.data;
    }

    async acceptInvitation(
        body: AcceptUserInvitationRequest
    ): Promise<AcceptUserInvitationResponse> {
        const { data } = await this.client.request<
            Response<AcceptUserInvitationResponse>
        >({ url: "/users/invitations/accept", method: "POST", data: body });

        return data.data;
    }
}

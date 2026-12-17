/** biome-ignore-all lint/style/noParameterProperties: todas as actions do SDK recebem o Client por parameter property; manter o formato uniforme entre elas. */

import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    JoinWaitlistRequest,
    LeaveWaitlistRequest,
    WaitlistEntryDTO,
    WaitlistJoined,
    WaitlistLeft,
    WaitlistSummaryDTO,
} from "../../types";

export default class WaitlistActions {
    constructor(private readonly client: Client) {
        this.client = client;
    }

    /** Public: answers without a session, with the same body for new and repeated emails. */
    async join(body: JoinWaitlistRequest): Promise<WaitlistJoined> {
        const { data } = await this.client.request<Response<WaitlistJoined>>({
            url: "/waitlist",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** Public: the token from the confirmation email is the credential. */
    async leave(body: LeaveWaitlistRequest): Promise<WaitlistLeft> {
        const { data } = await this.client.request<Response<WaitlistLeft>>({
            url: "/waitlist/leave",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async summary(): Promise<WaitlistSummaryDTO> {
        const { data } = await this.client.request<
            Response<WaitlistSummaryDTO>
        >({
            url: "/waitlist/summary",
            method: "GET",
        });

        return data.data;
    }

    async export(): Promise<WaitlistEntryDTO[]> {
        const { data } = await this.client.request<
            Response<WaitlistEntryDTO[]>
        >({
            url: "/waitlist/export",
            method: "GET",
        });

        return data.data;
    }
}

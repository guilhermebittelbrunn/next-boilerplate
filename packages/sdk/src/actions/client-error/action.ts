import type { ClientErrorReport } from "@repo/shared/utils/helpers/clientErrorReport";
import type { Client } from "../../client/index";

export default class ClientErrorActions {
    private readonly client: Client;

    constructor(client: Client) {
        this.client = client;
    }

    /** Public: answers without a session and never says whether a collector is set. */
    async report(body: ClientErrorReport): Promise<void> {
        await this.client.request({
            url: "/client-errors",
            method: "POST",
            data: { ...body, app: this.client.config.project },
        });
    }
}

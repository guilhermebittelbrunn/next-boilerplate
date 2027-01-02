import { describe, expect, it, vi } from "vitest";
import ClientErrorActions from "../src/actions/client-error/action";
import type { Client } from "../src/client/index";

describe("ClientErrorActions.report", () => {
    it("posts the report under the client's own app", async () => {
        const request = vi.fn();
        const client = {
            request,
            config: { project: "web" },
        } as unknown as Client;
        const report = { page: "/en", type: "TypeError", frames: [] };

        await new ClientErrorActions(client).report({
            ...report,
            app: "app",
        } as typeof report);

        expect(request).toHaveBeenCalledWith({
            url: "/client-errors",
            method: "POST",
            data: { ...report, app: "web" },
        });
    });
});

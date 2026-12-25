import { beforeEach, describe, expect, it, vi } from "vitest";
import EntityActions from "../src/actions/entity/action";
import type { Client } from "../src/client/index";

const requestMock = vi.fn();
const client = { request: requestMock } as unknown as Client;

beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({
        data: { data: { items: [], nextCursor: null } },
    });
});

describe("EntityActions.list", () => {
    it("sends the search term with the page parameters", async () => {
        await new EntityActions(client).list({ limit: 20, search: "joao" });

        expect(requestMock).toHaveBeenCalledWith({
            url: "/entities",
            method: "GET",
            params: { limit: 20, search: "joao" },
        });
    });

    it("leaves the parameter out when there is no term", async () => {
        await new EntityActions(client).list({ limit: 20, search: "" });

        expect(requestMock.mock.calls[0][0].params).toEqual({ limit: 20 });
    });
});

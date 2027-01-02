import { beforeEach, describe, expect, it, vi } from "vitest";
import UserActions from "../src/actions/user/user/action";
import type { Client } from "../src/client/index";
import { UserType } from "../src/types";

const requestMock = vi.fn();
const client = { request: requestMock } as unknown as Client;
const page = { items: [], nextCursor: "next" };

beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ data: { data: page } });
});

describe("UserActions.list", () => {
    it("sends the page, the type and the address", async () => {
        const query = {
            limit: 20,
            cursor: "abc",
            type: UserType.COMMON,
            email: "ana@example.com",
        };

        await expect(new UserActions(client).list(query)).resolves.toEqual(
            page
        );

        expect(requestMock).toHaveBeenCalledWith({
            url: "/users",
            method: "GET",
            params: query,
        });
    });

    it("leaves empty parameters out", async () => {
        await new UserActions(client).list({ cursor: null, email: "" });

        expect(requestMock.mock.calls[0][0].params).toEqual({});
    });
});

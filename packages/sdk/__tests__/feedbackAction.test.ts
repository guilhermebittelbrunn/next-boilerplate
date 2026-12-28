import { beforeEach, describe, expect, it, vi } from "vitest";
import FeedbackActions from "../src/actions/feedback/action";
import type { Client } from "../src/client/index";
import { FeedbackStatus } from "../src/types";

const requestMock = vi.fn();
const client = { request: requestMock } as unknown as Client;

beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ data: { data: { id: "f1" } } });
});

describe("FeedbackActions", () => {
    it("encodes the id and sends only the status", async () => {
        await new FeedbackActions(client).updateStatus({
            id: "a/b",
            status: FeedbackStatus.RESOLVED,
        });

        expect(requestMock).toHaveBeenCalledWith({
            url: "/feedback/a%2Fb",
            method: "PUT",
            data: { status: "resolved" },
        });
    });

    it("omits the list parameters that were not given", async () => {
        await new FeedbackActions(client).list({ cursor: null });

        expect(requestMock).toHaveBeenCalledWith({
            url: "/feedback",
            method: "GET",
            params: {},
        });
    });
});

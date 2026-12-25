import { beforeEach, describe, expect, it, vi } from "vitest";
import FeatureFlagActions from "../src/actions/feature-flag/action";
import type { Client } from "../src/client/index";
import type { FeatureFlagKey } from "../src/types/feature-flag";

const requestMock = vi.fn();
const client = { request: requestMock } as unknown as Client;
const actions = new FeatureFlagActions(client);

beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ data: { data: { ok: true } } });
});

describe("FeatureFlagActions", () => {
    it("calls each route with its method", async () => {
        await actions.list();
        await actions.decisions();
        await actions.example();

        expect(requestMock.mock.calls.map(([config]) => config)).toEqual([
            { url: "/feature-flags", method: "GET" },
            { url: "/feature-flags/decisions", method: "GET" },
            { url: "/feature-flags/example", method: "GET" },
        ]);
    });

    it("sends the update body and encodes the key in the path", async () => {
        await actions.update("a/b" as FeatureFlagKey, { mode: "on" });

        expect(requestMock).toHaveBeenCalledWith({
            url: "/feature-flags/a%2Fb",
            method: "PUT",
            data: { mode: "on" },
        });
    });
});

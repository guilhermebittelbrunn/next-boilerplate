import { describe, expect, it, vi } from "vitest";
import EntityActions from "../src/actions/entity/action";
import type { Client } from "../src/client/index";

const result = { applied: 2, changedIds: ["a"] };

function setup() {
    const request = vi.fn().mockResolvedValue({ data: { data: result } });
    return {
        request,
        actions: new EntityActions({ request } as unknown as Client),
    };
}

describe("EntityActions bulk operations", () => {
    it.each([
        ["delete", (a: EntityActions) => a.deleteBulk(["a", "b"]), {}],
        ["restore", (a: EntityActions) => a.restoreBulk(["a", "b"]), {}],
        [
            "status",
            (a: EntityActions) => a.updateStatusBulk(["a", "b"], false),
            { enabled: false },
        ],
    ])("posts to /entities/bulk/%s", async (operation, call, extra) => {
        const { request, actions } = setup();

        await expect(call(actions)).resolves.toEqual(result);
        expect(request).toHaveBeenCalledWith({
            url: `/entities/bulk/${operation}`,
            method: "POST",
            data: { ids: ["a", "b"], ...extra },
        });
    });
});

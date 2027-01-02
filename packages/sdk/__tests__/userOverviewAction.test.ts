import { describe, expect, it, vi } from "vitest";
import UserActions from "../src/actions/user/user/action";
import type { Client } from "../src/client";

describe("user.overview", () => {
    it("reads the overview of one person", async () => {
        const overview = { billing: null };
        const request = vi.fn().mockResolvedValue({ data: { data: overview } });
        const actions = new UserActions({ request } as unknown as Client);

        await expect(actions.overview("profile-1")).resolves.toBe(overview);
        expect(request).toHaveBeenCalledWith({
            url: "/users/profile-1/overview",
            method: "GET",
        });
    });
});

import { describe, expect, it, vi } from "vitest";
import AuthActions from "../src/actions/auth/action";
import type { Client } from "../src/client/index";

describe("AuthActions.signUpAccess", () => {
    it("reads the public sign-up mode, giving up after three seconds", async () => {
        const request = vi.fn().mockResolvedValue({
            data: { data: { mode: "invite", waitlist: true } },
        });

        const result = await new AuthActions({
            request,
        } as unknown as Client).signUpAccess();

        expect(result).toEqual({ mode: "invite", waitlist: true });
        expect(request).toHaveBeenCalledWith({
            url: "/auth/sign-up",
            method: "GET",
            timeout: 3000,
        });
    });
});

import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it, vi } from "vitest";
import {
    isPasswordCompromised,
    showPasswordCompromised,
} from "../utils/helpers/passwordRefusal";

function apiError(code: string): AxiosError {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError(
        "Request failed",
        "ERR_BAD_REQUEST",
        config,
        {},
        {
            status: 400,
            statusText: "Bad Request",
            headers: new AxiosHeaders(),
            config,
            data: { error: { code } },
        }
    );
}

describe("compromised password refusal", () => {
    it("recognizes its own code and no other error", () => {
        expect(
            isPasswordCompromised(apiError("AUTH_PASSWORD_COMPROMISED"))
        ).toBe(true);
        expect(isPasswordCompromised(apiError("AUTH_PASSWORD_TOO_SHORT"))).toBe(
            false
        );
        expect(isPasswordCompromised(new Error("offline"))).toBe(false);
        expect(isPasswordCompromised(null)).toBe(false);
    });

    it("puts the message on the password field and focuses it", () => {
        const form = { setError: vi.fn(), setFocus: vi.fn() };

        showPasswordCompromised(
            form,
            apiError("AUTH_PASSWORD_COMPROMISED"),
            "en"
        );

        expect(form.setError).toHaveBeenCalledWith("password", {
            message: expect.any(String),
        });
        expect(form.setFocus).toHaveBeenCalledWith("password", {
            shouldSelect: true,
        });
    });
});

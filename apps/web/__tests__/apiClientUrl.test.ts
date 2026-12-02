import FormattedError from "@repo/shared/utils/helpers/formattedError";
import type { AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

const API_URL = "http://localhost:3002";

async function loadApiClient(apiUrl: string | undefined) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);
    const { apiClient } = await import("@/shared/lib/client");
    const adapter = vi.fn<AxiosAdapter>((config) =>
        Promise.resolve({
            data: { data: [] },
            status: 200,
            statusText: "OK",
            headers: {},
            config,
        })
    );
    apiClient.restClient.defaults.adapter = adapter;
    return { apiClient, adapter };
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("apiClient without NEXT_PUBLIC_API_URL", () => {
    it.each([
        ["missing", undefined],
        ["empty", ""],
    ])(
        "refuses the call when the variable is %s, without sending it",
        async (_label, apiUrl) => {
            const consoleError = vi
                .spyOn(console, "error")
                .mockImplementation(() => {
                    return;
                });
            const { apiClient, adapter } = await loadApiClient(apiUrl);

            await expect(
                apiClient.request({ url: "/contact", method: "GET" })
            ).rejects.toMatchObject({
                code: "ERR_API_URL_NOT_CONFIGURED",
                message: expect.stringContaining("NEXT_PUBLIC_API_URL"),
            });
            expect(adapter).not.toHaveBeenCalled();
            expect(consoleError).toHaveBeenCalledOnce();
            expect(consoleError.mock.calls[0]?.[0]).toContain(
                "NEXT_PUBLIC_API_URL"
            );
        }
    );

    it("reports the missing variable once, however many calls fail", async () => {
        const consoleError = vi
            .spyOn(console, "error")
            .mockImplementation(() => {
                return;
            });
        const { apiClient } = await loadApiClient("");

        await expect(
            apiClient.request({ url: "/contact" })
        ).rejects.toBeDefined();
        await expect(
            apiClient.request({ url: "/contact-again" })
        ).rejects.toBeDefined();

        expect(consoleError).toHaveBeenCalledOnce();
    });

    it("shows the translated unexpected-error copy instead of the developer message", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {
            return;
        });
        const { apiClient } = await loadApiClient("");

        const error = await apiClient
            .request({ url: "/contact" })
            .catch((reason: unknown) => reason);

        expect(new FormattedError(error, "pt-br").message).toBe(
            new FormattedError(undefined, "pt-br").message
        );
    });
});

describe("apiClient with NEXT_PUBLIC_API_URL", () => {
    it("sends the call to the configured API", async () => {
        const consoleError = vi.spyOn(console, "error");
        const { apiClient, adapter } = await loadApiClient(API_URL);

        await apiClient.request({ url: "/contact", method: "GET" });

        expect(apiClient.restClient.defaults.baseURL).toBe(API_URL);
        expect(adapter).toHaveBeenCalledOnce();
        expect(consoleError).not.toHaveBeenCalled();
    });
});

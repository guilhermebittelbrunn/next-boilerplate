import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { reportMock, loadedMock } = vi.hoisted(() => ({
    reportMock: vi.fn(),
    loadedMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => {
    loadedMock();
    return { apiClient: { clientError: { report: reportMock } } };
});

async function loadReporter() {
    return (await import("@/shared/lib/reportClientError")).reportClientError;
}

beforeEach(() => {
    vi.resetModules();
    reportMock.mockReset().mockResolvedValue(undefined);
    loadedMock.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("reportClientError", () => {
    it.each([undefined, "false"])(
        "does not even load the client with the indicator at %j",
        async (value) => {
            vi.stubEnv("CLIENT_ERROR_REPORTING_ENABLED", value);

            (await loadReporter())(new Error("boom"));
            await vi.dynamicImportSettled();

            expect(loadedMock).not.toHaveBeenCalled();
            expect(reportMock).not.toHaveBeenCalled();
        }
    );

    it("reports once when the build saw a collector, and swallows a refusal", async () => {
        vi.stubEnv("CLIENT_ERROR_REPORTING_ENABLED", "true");
        reportMock.mockRejectedValue(new Error("429"));
        const report = await loadReporter();
        const error = new Error("boom");

        report(error);
        report(error);

        await vi.waitFor(() => expect(reportMock).toHaveBeenCalledTimes(1));
    });
});

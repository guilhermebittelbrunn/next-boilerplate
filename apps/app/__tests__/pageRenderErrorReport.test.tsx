import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminErrorBoundary from "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/error";
import CommonErrorBoundary from "@/app/[locale]/(authenticated)/(common)/(pages)/error";

const { reportMock } = vi.hoisted(() => ({ reportMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { clientError: { report: reportMock } },
}));
vi.mock("@/shared/components/ui/Container", () => ({
    Container: () => null,
}));

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

describe("page error boundaries", () => {
    it.each([
        ["common", CommonErrorBoundary],
        ["admin", AdminErrorBoundary],
    ])("sends the %s page error once", async (area, Boundary) => {
        vi.stubEnv("CLIENT_ERROR_REPORTING_ENABLED", "true");
        reportMock.mockReset().mockResolvedValue(undefined);
        const error = new Error("boom");
        error.name = `${area}Error`;

        render(
            <StrictMode>
                <Boundary error={error} reset={vi.fn()} />
            </StrictMode>
        );

        await vi.waitFor(() => expect(reportMock).toHaveBeenCalled());
        await vi.dynamicImportSettled();
        expect(reportMock).toHaveBeenCalledTimes(1);
        expect(reportMock.mock.calls[0]?.[0]).toMatchObject({
            type: `${area}Error`,
        });
    });
});

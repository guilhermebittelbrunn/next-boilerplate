import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { exampleMock, errorAlertMock } = vi.hoisted(() => ({
    exampleMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { featureFlag: { example: () => exampleMock() } },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    useAlert: () => ({ errorAlert: errorAlertMock, successAlert: vi.fn() }),
}));

const { FeatureFlagSection } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/playground/(components)/FeatureFlagSection"
);

const translations = globalTranslations["pt-br"];
const copy = translations.apps.app.pages.common.playground.featureFlag;

const callExample = () => {
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { mutations: { retry: false } },
                })
            }
        >
            <FeatureFlagSection />
        </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: copy.action }));
};

beforeEach(() => {
    exampleMock.mockReset();
    errorAlertMock.mockReset();
});

describe("FeatureFlagSection", () => {
    it("says the guarded route answered", async () => {
        exampleMock.mockResolvedValue({ available: true });

        callExample();

        await waitFor(() =>
            expect(screen.getByText(copy.success)).toBeTruthy()
        );
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("warns with the translated refusal when the key is off for the account", async () => {
        exampleMock.mockRejectedValue({
            isAxiosError: true,
            response: {
                status: 403,
                data: { error: { code: "FEATURE_DISABLED" } },
            },
        });

        callExample();

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalled());
        expect(errorAlertMock.mock.calls[0]?.[0]).toContain(
            translations.packages.utils.apiErrors.FEATURE_DISABLED
        );
        expect(screen.queryByText(copy.success)).toBeNull();
    });
});

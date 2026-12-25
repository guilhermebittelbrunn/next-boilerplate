import type { FeatureFlagDTO } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const { updateMock } = vi.hoisted(() => ({ updateMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { featureFlag: { update: updateMock } },
}));

const { useUpdateFeatureFlag } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/(hooks)/useUpdateFeatureFlag"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const flag = (mode: FeatureFlagDTO["mode"]): FeatureFlagDTO => ({
    key: "playgroundExample",
    mode,
    organizations: [],
    defaultEnabled: false,
    reviewBy: "2999-01-01",
    updatedAt: null,
});

describe("useUpdateFeatureFlag", () => {
    it("keeps the saved value when an older list read answers after the save", async () => {
        const queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
                mutations: { retry: false },
            },
        });
        const queryKey = queryKeys.featureFlags.list();
        queryClient.setQueryData(queryKey, [flag("off")]);
        updateMock.mockResolvedValue(flag("on"));

        let answerStaleRead: (flags: FeatureFlagDTO[]) => void = () => {
            throw new Error("read not started");
        };
        const staleRead = queryClient
            .fetchQuery({
                queryKey,
                queryFn: () =>
                    new Promise<FeatureFlagDTO[]>((resolve) => {
                        answerStaleRead = resolve;
                    }),
                staleTime: 0,
            })
            .catch(() => null);

        const { result } = renderHook(
            () => useUpdateFeatureFlag("playgroundExample"),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={queryClient}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );
        await act(() => result.current.mutateAsync({ mode: "on" }));
        answerStaleRead([flag("off")]);
        await staleRead;

        expect(queryClient.getQueryData(queryKey)).toEqual([flag("on")]);
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, apiMock } = vi.hoisted(() => ({
    queryMock: vi.fn(),
    apiMock: vi.fn(),
}));

vi.mock("@/shared/hooks/useAuthorizedQuery", () => ({
    useAuthorizedQuery: (options: unknown) => {
        queryMock(options);
        return {};
    },
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { user: { signupOrigins: apiMock } },
}));

const { useSignupOrigins } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(hooks)/useSignupOrigins"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const WEEK = 7;

beforeEach(() => vi.clearAllMocks());

describe("useSignupOrigins", () => {
    it("asks for and caches the chosen period", async () => {
        useSignupOrigins(WEEK);
        const [options] = queryMock.mock.calls[0] as [
            { queryKey: unknown; queryFn: () => Promise<unknown> },
        ];
        await options.queryFn();

        expect(apiMock).toHaveBeenCalledWith(WEEK);
        expect(options.queryKey).toEqual(queryKeys.users.signupOrigins(WEEK));
    });
});

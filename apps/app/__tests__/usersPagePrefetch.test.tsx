import type { DehydratedState } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, isImpersonatingMock } = vi.hoisted(() => ({
    listMock: vi.fn(),
    isImpersonatingMock: vi.fn(),
}));

vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: () =>
        Promise.resolve({
            user: {
                list: listMock,
                listInvitations: () =>
                    Promise.resolve({ enabled: false, items: [] }),
            },
        }),
}));
vi.mock("@/lib/server/panelMetadata", () => ({
    panelPageMetadata: () => vi.fn(),
}));
vi.mock("@/lib/server/panelSnapshot", () => ({
    isImpersonating: () => isImpersonatingMock(),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient",
    () => ({ UsersListClient: () => null })
);

const { default: UsersPage } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/page"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const firstPage = { items: [{ id: "p1" }], nextCursor: "next" };

async function prefetched() {
    const element = (await UsersPage()) as ReactElement<{
        state: DehydratedState;
    }>;
    return element.props.state.queries;
}

beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue(firstPage);
    isImpersonatingMock.mockResolvedValue(false);
});

describe("admin users page prefetch", () => {
    it("hydrates one page under the key the list reads", async () => {
        const queries = await prefetched();

        expect(listMock).toHaveBeenCalledExactlyOnceWith({ limit: 20 });
        const list = queries.find(
            (query) =>
                JSON.stringify(query.queryKey) ===
                JSON.stringify(queryKeys.users.list())
        );
        expect(list?.state.data).toEqual({
            pages: [firstPage],
            pageParams: [null],
        });
    });

    it("prefetches nothing while impersonating", async () => {
        isImpersonatingMock.mockResolvedValue(true);

        expect(await prefetched()).toEqual([]);
        expect(listMock).not.toHaveBeenCalled();
    });
});

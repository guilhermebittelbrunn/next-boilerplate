import { globalTranslations } from "@repo/internationalization/translations/global";
import { UserType } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listParamsMock, listResult } = vi.hoisted(() => ({
    listParamsMock: vi.fn(),
    listResult: { data: [] as unknown[], hasNextPage: false },
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock("@/shared/lib/client", () => ({ apiClient: {} }));

vi.mock("@/shared/hooks/useDebouncedValue", () => ({
    useDebouncedValue: (value: string) => value,
}));

vi.mock("@/shared/hooks/useListUsers", () => ({
    useListUsers: (params: unknown) => {
        listParamsMock(params);
        return { ...listResult, isFetching: false, refetch: vi.fn() };
    },
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ setPanelEnvironment: vi.fn() }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useUserCrud",
    () => ({
        useUserCrud: () => ({
            deleteUserMutation: { mutate: vi.fn() },
            toggleUserStatusMutation: { mutate: vi.fn(), isPending: false },
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useListUserInvitations",
    () => ({
        useListUserInvitations: () => ({
            data: undefined,
            isError: false,
            isFetching: false,
            refetch: vi.fn(),
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useUserInvitationActions",
    () => ({
        useUserInvitationActions: () => ({
            inviteUserMutation: { mutate: vi.fn(), isPending: false },
            cancelInvitationMutation: { mutateAsync: vi.fn() },
        }),
    })
);

const { UsersListClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient"
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.users.list;

const ONE_HOUR_IN_SECONDS = 3600;

const account = (id: string, displayName: string) => ({
    id,
    displayName,
    email: `${id}@example.com`,
    type: UserType.COMMON,
    uid: id,
});

const search = (value: string) =>
    fireEvent.change(screen.getByPlaceholderText(copy.searchPlaceholder), {
        target: { value },
    });

beforeEach(() => {
    cleanup();
    listParamsMock.mockReset();
    listResult.data = [account("ana", "Ana"), account("bruno", "Bruno")];
    listResult.hasNextPage = true;
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
});

describe("admin users list search", () => {
    it("filters a partial term on the loaded rows without asking the server", () => {
        render(<UsersListClient />);

        search("brun");

        expect(screen.queryByText("Ana")).toBeNull();
        expect(screen.getByText("Bruno")).toBeTruthy();
        expect(listParamsMock).toHaveBeenLastCalledWith({ email: undefined });
    });

    it("sends a whole address to the server, lowercased", () => {
        render(<UsersListClient />);

        search(" Old@Example.com ");

        expect(listParamsMock).toHaveBeenLastCalledWith({
            email: "old@example.com",
        });
        expect(screen.queryByText(copy.searchHint)).toBeNull();
    });

    it("warns how far a partial search reaches only while pages remain", () => {
        render(<UsersListClient />);
        expect(screen.getByText(copy.searchHint)).toBeTruthy();

        cleanup();
        listResult.hasNextPage = false;
        render(<UsersListClient />);

        expect(screen.queryByText(copy.searchHint)).toBeNull();
    });

    it.each([
        [true, copy.emptyPage],
        [false, copy.empty],
    ])(
        "words an empty page by whether there is a next one (%s)",
        (hasNextPage, text) => {
            listResult.data = [];
            listResult.hasNextPage = hasNextPage;

            render(<UsersListClient />);

            expect(screen.getByText(text)).toBeTruthy();
        }
    );
});

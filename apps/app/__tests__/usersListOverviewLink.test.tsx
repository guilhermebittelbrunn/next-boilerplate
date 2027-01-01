import { globalTranslations } from "@repo/internationalization/translations/global";
import { UserType } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listUsersMock } = vi.hoisted(() => ({ listUsersMock: vi.fn() }));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock("@/shared/lib/client", () => ({ apiClient: {} }));

vi.mock("@/shared/hooks/useListUsers", () => ({
    useListUsers: () => listUsersMock(),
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

const { missingName } =
    globalTranslations["pt-br"].apps.app.pages.admin.users.list;

function overviewLinks(user: {
    displayName: string | null;
    email: string | null;
}) {
    listUsersMock.mockReturnValue({
        data: [{ id: "p1", type: UserType.COMMON, uid: "uid-1", ...user }],
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
    });
    render(<UsersListClient />);
    return screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href") === "/pt-br/admin/users/p1")
        .map((link) => link.textContent);
}

const ONE_HOUR_IN_SECONDS = 3600;

beforeEach(() => {
    cleanup();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
});

describe("overview link on the admin users list", () => {
    it.each([
        ["the name", "Ana", "ana@example.com", "Ana"],
        ["the email", null, "ana@example.com", "ana@example.com"],
        ["the missing-name text", null, null, missingName],
    ])("is a single link on %s", (_, displayName, email, text) => {
        expect(overviewLinks({ displayName, email })).toEqual([text]);
    });
});

import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listUsersMock, actionsMenuSpy, pushMock, refreshMock } = vi.hoisted(
    () => ({
        listUsersMock: vi.fn(),
        actionsMenuSpy: vi.fn(),
        pushMock: vi.fn(),
        refreshMock: vi.fn(),
    })
);

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, refresh: refreshMock }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        changeToAdminContext: vi.fn(),
        changeToCommonContext: vi.fn(),
        setAuthRequestContext: vi.fn(),
        clearAuthRequestContext: vi.fn(),
    },
}));

vi.mock("@/shared/hooks/useListUsers", () => ({
    useListUsers: () => listUsersMock(),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useUserCrud",
    () => ({
        useUserCrud: () => ({
            deleteUserMutation: { mutate: vi.fn() },
            toggleUserStatusMutation: {
                mutate: vi.fn(),
                isPending: false,
                variables: undefined,
            },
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

vi.mock(
    "@repo/design-system/components/ui/add-button",
    () => import("@repo/design-system/components/ui")
);
vi.mock(
    "@repo/design-system/components/ui/action-menu",
    () => import("@repo/design-system/components/ui")
);
vi.mock(
    "@repo/design-system/components/ui/table",
    () => import("@repo/design-system/components/ui")
);
vi.mock("@repo/design-system/components/ui", () => ({
    AddButton: () => <button type="button">add</button>,
    ActionsMenu: (props: Record<string, unknown>) => {
        actionsMenuSpy(props);
        return <div />;
    },
    Table: <TRow,>({
        columns,
        dataSource,
    }: {
        columns: {
            dataIndex: string;
            render?: (value: unknown, row: TRow) => ReactNode;
        }[];
        dataSource: TRow[];
    }) => (
        <div>
            {dataSource.map((row, rowIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: stable fixture order
                <div key={rowIndex}>
                    {columns.map((column) => (
                        <div key={column.dataIndex}>
                            {column.render?.(
                                (row as Record<string, unknown>)[
                                    column.dataIndex
                                ],
                                row
                            )}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    ),
}));

const { UsersListClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient"
);
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);
const { clearPanelCookies, IMPERSONATE_UID_COOKIE, PANEL_ROLE_COOKIE } =
    await import("@/shared/lib/panelState");

type MenuItem = { key: string; label: string; onClick?: () => void };
type MenuProps = { items?: MenuItem[] };

const STALE_KEY = ["users", "list"];

function user(overrides: Record<string, unknown> = {}) {
    return {
        id: "p1",
        type: UserType.COMMON,
        reference_id: "uid-ana",
        createdAt: "2026-08-02T12:00:00.000Z",
        updatedAt: "2026-08-02T12:00:00.000Z",
        deletedAt: null,
        uid: "uid-ana",
        email: "ana@example.com",
        emailVerified: true,
        displayName: "Ana",
        photoURL: null,
        phoneNumber: null,
        disabled: false,
        metadata: {
            creationTime: "Sat, 02 Aug 2026 12:00:00 GMT",
            lastSignInTime: null,
            lastRefreshTime: null,
        },
        providerData: [],
        customClaims: null,
        ...overrides,
    };
}

function givenUsers(rows: ReturnType<typeof user>[]) {
    listUsersMock.mockReturnValue({
        data: rows,
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
    });
}

function givenLocale(locale: string) {
    const ONE_HOUR_IN_SECONDS = 3600;
    setCookie("x-locale", locale, ONE_HOUR_IN_SECONDS);
}

function cookie(name: string): string | null {
    const entry = document.cookie
        .split("; ")
        .find((part) => part.startsWith(`${name}=`));
    return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

function renderList() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(STALE_KEY, [{ id: "row-of-previous-subject" }]);
    const store = createPanelStore({
        profileKind: "admin",
        panelRequestRole: UserRoleLevel.ADMIN,
        impersonatedFirebaseUid: null,
    });
    render(
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={store}>
                <UsersListClient />
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
    return { queryClient, store };
}

function viewAccountItemOfRow(rowIndex: number, rowCount: number) {
    const lastRender = actionsMenuSpy.mock.calls.slice(-rowCount);
    const props = lastRender[rowIndex]?.[0] as MenuProps | undefined;
    return props?.items?.find((item) => item.key === "view-account");
}

beforeEach(() => {
    listUsersMock.mockReset();
    actionsMenuSpy.mockReset();
    pushMock.mockReset();
    refreshMock.mockReset();
    givenLocale("pt-br");
});

afterEach(() => {
    clearPanelCookies();
    vi.unstubAllEnvs();
});

describe("view account on the admin users list", () => {
    it.each([
        ["pt-br", "Ver conta"],
        ["en", "View account"],
        ["es", "Ver cuenta"],
    ])("labels the action from the dictionary in %s", (locale, label) => {
        givenLocale(locale);
        givenUsers([user()]);

        renderList();

        expect(viewAccountItemOfRow(0, 1)?.label).toBe(label);
    });

    it("offers the action on common rows, disabled ones included, and never on admin rows", () => {
        const rows = [
            user(),
            user({ id: "p2", reference_id: "uid-off", disabled: true }),
            user({
                id: "p-own",
                uid: "admin-uid",
                reference_id: "admin-uid",
                type: UserType.ADMIN,
            }),
            user({
                id: "p-other-admin",
                uid: "other-admin",
                reference_id: "other-admin",
                type: UserType.ADMIN,
            }),
        ];
        givenUsers(rows);

        renderList();

        const offered = rows.map((_, rowIndex) =>
            Boolean(viewAccountItemOfRow(rowIndex, rows.length))
        );
        expect(offered).toEqual([true, true, false, false]);
    });

    it.each([
        ["split", "/pt-br"],
        ["single", "/pt-br/dashboard"],
    ])(
        "in %s, records the target and opens %s in a single navigation",
        (layout, path) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
            givenUsers([user()]);
            const { queryClient, store } = renderList();

            act(() => viewAccountItemOfRow(0, 1)?.onClick?.());

            expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.COMMON);
            expect(cookie(IMPERSONATE_UID_COOKIE)).toBe("uid-ana");
            expect(store.getState().panelRequestRole).toBe(
                UserRoleLevel.COMMON
            );
            expect(store.getState().impersonatedFirebaseUid).toBe("uid-ana");
            expect(store.getState().impersonatedLabel).toBe("Ana");
            expect(queryClient.getQueryData(STALE_KEY)).toBeUndefined();
            expect(pushMock).toHaveBeenCalledTimes(1);
            expect(pushMock).toHaveBeenCalledWith(path);
            expect(refreshMock).not.toHaveBeenCalled();
        }
    );

    it("labels a nameless, emailless target the way the picker does", () => {
        givenUsers([
            user({
                reference_id: "abcdefgh12345678",
                displayName: null,
                email: null,
            }),
        ]);
        const { store } = renderList();

        act(() => viewAccountItemOfRow(0, 1)?.onClick?.());

        expect(store.getState().impersonatedLabel).toBe("abcdefgh");
    });
});

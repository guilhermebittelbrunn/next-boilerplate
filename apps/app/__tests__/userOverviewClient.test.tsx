import { globalTranslations } from "@repo/internationalization/translations/global";
import { type UserOverviewDTO, UserType } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    overview: vi.fn(),
    events: vi.fn(),
    archive: vi.fn(),
    replace: vi.fn(),
    actionsMenu: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        push: vi.fn(),
        back: vi.fn(),
        replace: mocks.replace,
    }),
    useParams: () => ({ locale: "pt-br", id: "p1" }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        user: { overview: mocks.overview, delete: mocks.archive },
        audit: { list: mocks.events },
    },
}));

vi.mock("@/shared/hooks/useAuthorizedQuery", async () => ({
    useAuthorizedQuery: (await import("@tanstack/react-query")).useQuery,
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ setPanelEnvironment: vi.fn() }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: vi.fn() }),
}));

vi.mock("@repo/design-system/components/ui/action-menu", () => ({
    ActionsMenu: (props: Record<string, unknown>) => {
        mocks.actionsMenu(props);
        return <div data-testid="actions" />;
    },
}));

const { UserOverviewClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/[id]/UserOverviewClient"
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.users;
const apiErrors = globalTranslations["pt-br"].packages.utils.apiErrors;

function overview(
    overrides: Partial<UserOverviewDTO> = {},
    user: Partial<UserOverviewDTO["user"]> = {}
): UserOverviewDTO {
    return {
        user: {
            id: "p1",
            uid: "uid-ana",
            reference_id: "uid-ana",
            type: UserType.COMMON,
            displayName: "Ana Souza",
            email: "ana@example.com",
            photoURL: null,
            disabled: false,
            createdAt: "2026-03-01T10:00:00.000Z",
            lastAccessAt: null,
            lastTokenRefreshAt: null,
            signInProviderIds: ["password", "google.com"],
            ...user,
        },
        billing: null,
        organization: null,
        ...overrides,
    };
}

const NOTHING_BOUGHT = {
    subscription: null,
    paymentPending: false,
    creditBalance: 0,
    purchases: [],
    purchasesTruncated: false,
    stripeCustomerUrl: null,
};

function apiError(code: string) {
    return Object.assign(new Error(code), {
        isAxiosError: true,
        response: { data: { error: { code } } },
    });
}

const ONE_HOUR_IN_SECONDS = 3600;
const REQUEST_MS = 20;

type MenuProps = {
    onDelete?: () => Promise<unknown>;
    items?: { key: string }[];
};

const lastMenu = () => mocks.actionsMenu.mock.calls.at(-1)?.[0] as MenuProps;

const section = (name: string) => screen.queryByRole("region", { name });

async function renderOverview(data: UserOverviewDTO) {
    mocks.overview.mockResolvedValue(data);
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: {
                        queries: { retry: false },
                        mutations: { retry: false },
                    },
                })
            }
        >
            <UserOverviewClient />
        </QueryClientProvider>
    );
    await screen.findByRole("region", { name: copy.overview.account.title });
}

beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
    mocks.events.mockResolvedValue({ items: [], nextCursor: null });
    mocks.archive.mockResolvedValue(undefined);
});

describe("admin user overview", () => {
    it("leaves out the blocks the API answers as null", async () => {
        await renderOverview(overview());

        expect(section(copy.overview.billing.title)).toBeNull();
        expect(section(copy.overview.organization.title)).toBeNull();
        expect(section(copy.overview.events.title)).not.toBeNull();
        expect(screen.getByText(copy.list.lastAccess.never)).toBeTruthy();
    });

    it("says there is no subscription and omits the purchase table", async () => {
        await renderOverview(overview({ billing: NOTHING_BOUGHT }));

        expect(
            screen.getByText(copy.overview.billing.noSubscription)
        ).toBeTruthy();
        expect(screen.queryByText(copy.overview.billing.purchases)).toBeNull();
    });

    it("keeps the account visible when the events fail", async () => {
        mocks.events.mockRejectedValue(apiError("PAGINATION_INDEX_MISSING"));
        await renderOverview(overview());

        expect(await screen.findByRole("alert")).toBeTruthy();
        expect(section(copy.overview.account.title)).not.toBeNull();
    });

    it("links the audit trail filtered by the person", async () => {
        await renderOverview(overview());

        expect(
            screen
                .getByRole("link", { name: copy.overview.events.viewAll })
                .getAttribute("href")
        ).toBe("/pt-br/admin/audit?userId=p1");
    });

    it("locks the switch and offers no archive on the own account", async () => {
        await renderOverview(overview({}, { uid: "admin-uid" }));

        expect(screen.getByRole("switch")).toHaveProperty("disabled", true);
        expect(lastMenu().onDelete).toBeUndefined();
    });

    it("does not offer to view the account of an admin", async () => {
        await renderOverview(overview({}, { type: UserType.ADMIN }));

        expect(lastMenu().items).toBeUndefined();
    });

    it("goes back to the listing after archiving, without reading the person again", async () => {
        // A real request outlives the render that disables the query; an instant one would not.
        mocks.archive.mockImplementation(
            () => new Promise((resolve) => setTimeout(resolve, REQUEST_MS))
        );
        await renderOverview(overview());

        await lastMenu().onDelete?.();

        expect(mocks.replace).toHaveBeenCalledWith("/pt-br/admin/users");
        expect(mocks.overview).toHaveBeenCalledTimes(1);
    });

    it("stays on the screen when archiving fails", async () => {
        mocks.archive.mockRejectedValue(
            apiError("USERS_DELETE_BILLING_FAILED")
        );
        await renderOverview(overview());

        await expect(lastMenu().onDelete?.()).rejects.toThrow();

        expect(mocks.replace).not.toHaveBeenCalled();
        expect(section(copy.overview.account.title)).not.toBeNull();
    });

    it("says the person was not found instead of the content", async () => {
        mocks.overview.mockRejectedValue(apiError("USERS_NOT_FOUND"));
        render(
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } },
                    })
                }
            >
                <UserOverviewClient />
            </QueryClientProvider>
        );

        await waitFor(() =>
            expect(screen.getByText(apiErrors.USERS_NOT_FOUND)).toBeTruthy()
        );
        expect(screen.queryByTestId("actions")).toBeNull();
    });
});

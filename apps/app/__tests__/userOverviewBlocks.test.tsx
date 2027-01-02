import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    type UserOverviewDTO,
    type UserOverviewSubscriptionDTO,
    UserType,
} from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ overview: vi.fn(), events: vi.fn() }));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
    useParams: () => ({ locale: "pt-br", id: "p1" }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        user: { overview: mocks.overview },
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
    ActionsMenu: () => <div data-testid="actions" />,
}));

const { UserOverviewClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/[id]/UserOverviewClient"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const ONE_HOUR_IN_SECONDS = 3600;
const app = globalTranslations["pt-br"].apps.app.pages;
const copy = app.admin.users.overview;
const billingCopy = app.common.account.billing;
const apiErrors = globalTranslations["pt-br"].packages.utils.apiErrors;

const subscription: UserOverviewSubscriptionDTO = {
    status: "active",
    planName: "Pro",
    unitAmount: 4990,
    currency: "brl",
    interval: "month",
    intervalCount: 1,
    currentPeriodEnd: "2027-01-29T12:00:00.000Z",
    trialEnd: null,
    cancelAtPeriodEnd: false,
    refundStatus: null,
};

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
            displayName: "Ana",
            email: "ana@example.com",
            photoURL: null,
            disabled: false,
            createdAt: "2026-03-01T10:00:00.000Z",
            lastAccessAt: null,
            lastTokenRefreshAt: null,
            signInProviderIds: ["password"],
            ...user,
        },
        billing: null,
        organization: null,
        ...overrides,
    };
}

const billing = (
    over: Partial<NonNullable<UserOverviewDTO["billing"]>> = {}
): NonNullable<UserOverviewDTO["billing"]> => ({
    subscription,
    paymentPending: false,
    creditBalance: 0,
    purchases: [],
    purchasesTruncated: false,
    stripeCustomerUrl: null,
    ...over,
});

async function renderOverview(data: UserOverviewDTO) {
    mocks.overview.mockResolvedValue(data);
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <UserOverviewClient />
        </QueryClientProvider>
    );
    await screen.findByRole("region", { name: copy.account.title });
    return client;
}

const periodPrefix = (key: "renewsOn" | "endsOn" | "trialEndsOn") =>
    billingCopy[key].split("{date}")[0];

const shownPeriods = () =>
    (["renewsOn", "endsOn", "trialEndsOn"] as const).filter((key) =>
        screen.queryByText((text) => text.startsWith(periodPrefix(key)))
    );

beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
    mocks.events.mockResolvedValue({ items: [], nextCursor: null });
});

describe("billing block", () => {
    const trialEnd = "2027-01-05T12:00:00.000Z";

    it.each([
        ["active", {}, ["renewsOn"]],
        ["scheduled cancel", { cancelAtPeriodEnd: true }, ["endsOn"]],
        ["trial", { status: "trialing", trialEnd }, ["trialEndsOn"]],
        [
            "trial with scheduled cancel",
            { status: "trialing", trialEnd, cancelAtPeriodEnd: true },
            ["endsOn"],
        ],
        ["canceled", { status: "canceled" }, []],
        ["no period end", { currentPeriodEnd: null }, []],
    ] as const)("picks the date line for %s", async (_name, over, expected) => {
        await renderOverview(
            overview({
                billing: billing({
                    subscription: { ...subscription, ...over },
                }),
            })
        );

        expect(shownPeriods()).toEqual(expected);
    });

    it("shows a negative balance, the truncation notice and the Stripe link", async () => {
        await renderOverview(
            overview({
                billing: billing({
                    creditBalance: -1250,
                    paymentPending: true,
                    purchasesTruncated: true,
                    purchases: [
                        {
                            id: "cs_1",
                            priceId: "price_1",
                            productId: "prod_1",
                            productName: "Pacote",
                            amountTotal: null,
                            currency: null,
                            status: "refunded",
                            createdAt: "2026-04-01T10:00:00.000Z",
                            paidAt: null,
                            refundedAt: null,
                            refundStatus: null,
                        },
                    ],
                    stripeCustomerUrl:
                        "https://dashboard.stripe.com/test/customers/cus_1",
                }),
            })
        );

        expect(screen.getByText("-1.250").className).toContain(
            "text-destructive"
        );
        expect(screen.getByText(copy.billing.paymentPending)).toBeTruthy();
        expect(
            screen.getByText(
                copy.billing.purchasesTruncated.replace("{count}", "1")
            )
        ).toBeTruthy();
        expect(screen.getByText("—")).toBeTruthy();
        expect(
            screen.getByText(billingCopy.purchases.status.refunded)
        ).toBeTruthy();
        const link = screen.getByRole("link", {
            name: new RegExp(copy.billing.openStripe),
        });
        expect(link.getAttribute("href")).toBe(
            "https://dashboard.stripe.com/test/customers/cus_1"
        );
        expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    });
});

describe("disputed purchase", () => {
    it("labels it as disputed for the admin", async () => {
        await renderOverview(
            overview({
                billing: billing({
                    purchases: [
                        {
                            id: "cs_1",
                            priceId: "price_1",
                            productId: "prod_1",
                            productName: "Pacote",
                            amountTotal: 3400,
                            currency: "brl",
                            status: "disputed",
                            createdAt: "2026-04-01T10:00:00.000Z",
                            paidAt: "2026-04-01T10:00:00.000Z",
                            refundedAt: null,
                            refundStatus: null,
                        },
                    ],
                }),
            })
        );

        expect(
            screen.getByText(billingCopy.purchases.status.disputed)
        ).toBeTruthy();
    });
});

describe("refund of a withdrawal", () => {
    const refundCopy = billingCopy.withdrawals.status;

    it("shows a failed refund instead of calling the purchase refunded", async () => {
        await renderOverview(
            overview({
                billing: billing({
                    purchases: [
                        {
                            id: "cs_1",
                            priceId: "price_1",
                            productId: "prod_1",
                            productName: "Pacote",
                            amountTotal: 3400,
                            currency: "brl",
                            status: "refunded",
                            createdAt: "2026-04-01T10:00:00.000Z",
                            paidAt: null,
                            refundedAt: null,
                            refundStatus: "failed",
                        },
                    ],
                }),
            })
        );

        expect(screen.getByText(refundCopy.failed)).toBeTruthy();
        expect(
            screen.queryByText(billingCopy.purchases.status.refunded)
        ).toBeNull();
    });

    it("shows the refund next to the status of the subscription", async () => {
        await renderOverview(
            overview({
                billing: billing({
                    subscription: {
                        ...subscription,
                        status: "canceled",
                        refundStatus: "failed",
                    },
                }),
            })
        );

        expect(screen.getByText(billingCopy.status.canceled)).toBeTruthy();
        expect(screen.getByText(refundCopy.failed)).toBeTruthy();
    });
});

describe("team block", () => {
    const teamOf = (name: string) =>
        copy.organization.teamOf.replace("{name}", name);
    const membership = {
        joinedAt: "2026-03-02T09:00:00.000Z",
        role: "member" as const,
    };

    it("identifies the own team of an owner without a link", async () => {
        await renderOverview(
            overview({
                organization: { ...membership, role: "owner", owner: null },
            })
        );

        expect(screen.getByText(teamOf("Ana"))).toBeTruthy();
        expect(screen.queryByRole("link", { name: teamOf("Ana") })).toBeNull();
    });

    it("links a member to the owner, falling back to the e-mail on an empty name", async () => {
        await renderOverview(
            overview({
                organization: {
                    ...membership,
                    owner: {
                        id: "p2",
                        displayName: "",
                        email: "dona@example.com",
                        photoURL: null,
                    } as never,
                },
            })
        );

        expect(
            screen
                .getByRole("link", { name: teamOf("dona@example.com") })
                .getAttribute("href")
        ).toBe("/pt-br/admin/users/p2");
    });

    it("says the owner account is unavailable", async () => {
        await renderOverview(
            overview({ organization: { ...membership, owner: null } })
        );

        expect(
            screen.getByText(copy.organization.ownerUnavailable)
        ).toBeTruthy();
    });
});

describe("overview header and cached copy", () => {
    it("titles the screen with the e-mail when the name is empty", async () => {
        await renderOverview(overview({}, { displayName: "" }));

        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            "ana@example.com"
        );
    });

    it("drops the cached copy when the person no longer exists", async () => {
        const client = await renderOverview(overview());
        mocks.overview.mockRejectedValue(
            Object.assign(new Error("USERS_NOT_FOUND"), {
                isAxiosError: true,
                response: { data: { error: { code: "USERS_NOT_FOUND" } } },
            })
        );

        await client.refetchQueries({
            queryKey: queryKeys.users.overview("p1"),
        });

        await waitFor(() =>
            expect(screen.getByText(apiErrors.USERS_NOT_FOUND)).toBeTruthy()
        );
        expect(screen.queryByTestId("actions")).toBeNull();
    });

    it("keeps the cached copy on any other failed refetch", async () => {
        const client = await renderOverview(overview());
        mocks.overview.mockRejectedValue(new Error("offline"));

        await client.refetchQueries({
            queryKey: queryKeys.users.overview("p1"),
        });

        expect(screen.getByTestId("actions")).toBeTruthy();
    });
});

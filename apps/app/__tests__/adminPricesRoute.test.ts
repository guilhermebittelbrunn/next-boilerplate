import { globalTranslations } from "@repo/internationalization/translations/global";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    subscriptionMode: vi.fn(),
    account: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    impersonating: vi.fn(),
    list: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useMemo: (factory: () => unknown) => factory(),
}));
vi.mock("next/navigation", () => ({
    notFound: mocks.notFound,
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@repo/internationalization/client", () => ({
    getDictionaryForLocale: () => ({
        dictionary: globalTranslations["pt-br"],
        locale: "pt-br",
    }),
}));
vi.mock("@repo/next-config/product-mode", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    isSubscriptionMode: mocks.subscriptionMode,
}));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => mocks.account(),
}));
vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: async () => ({
        payments: { listPlanPrices: mocks.list },
    }),
}));
vi.mock("@/lib/server/panelMetadata", () => ({
    panelPageMetadata: () => () => ({}),
}));
vi.mock("@/lib/server/panelSnapshot", () => ({
    isImpersonating: mocks.impersonating,
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/prices/(pages)/(home)/PlanPricesClient",
    () => ({ PlanPricesClient: () => null })
);

const { default: PlanPricesPage } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/prices/(pages)/(home)/page"
);
const { useAdminNavRoutes } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/routes"
);

const menuUrls = () =>
    useAdminNavRoutes().SIDEBAR_ELEMENTS.map((item) =>
        "url" in item ? item.url : ""
    );

const enforced = (value: boolean) =>
    mocks.account.mockReturnValue({
        data: { planAccess: { enforced: value } },
    });

beforeEach(() => {
    mocks.subscriptionMode.mockReturnValue(true);
    mocks.impersonating.mockResolvedValue(false);
    mocks.list.mockReset().mockResolvedValue({ enabled: true, plans: [] });
    enforced(true);
});

describe("admin prices screen", () => {
    it("is a 404 and stays out of the menu outside subscription mode", async () => {
        mocks.subscriptionMode.mockReturnValue(false);

        await expect(PlanPricesPage()).rejects.toThrow("NEXT_NOT_FOUND");
        expect(menuUrls()).not.toContain("/pt-br/admin/prices");
    });

    it("stays out of the menu while billing is not configured", () => {
        enforced(false);
        expect(menuUrls()).not.toContain("/pt-br/admin/prices");

        mocks.account.mockReturnValue({ data: undefined });
        expect(menuUrls()).not.toContain("/pt-br/admin/prices");
    });

    it("sits right before My account and prefetches the list", async () => {
        await PlanPricesPage();

        expect(menuUrls().at(-2)).toContain("/admin/prices");
        expect(mocks.list).toHaveBeenCalledTimes(1);
    });
});

import { globalTranslations } from "@repo/internationalization/translations/global";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    enabled: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    impersonating: vi.fn(),
    list: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: undefined }),
}));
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
vi.mock("@repo/shared/utils/helpers/feedback", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    isFeedbackEnabled: mocks.enabled,
}));
vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: async () => ({ feedback: { list: mocks.list } }),
}));
vi.mock("@/lib/server/panelMetadata", () => ({
    panelPageMetadata: () => () => ({}),
}));
vi.mock("@/lib/server/panelSnapshot", () => ({
    isImpersonating: mocks.impersonating,
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/FeedbackListClient",
    () => ({ FeedbackListClient: () => null })
);

const { default: FeedbackPage } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/page"
);
const { useAdminNavRoutes } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/routes"
);

const menuUrls = () =>
    JSON.stringify(useAdminNavRoutes().SIDEBAR_ELEMENTS, (key, value) =>
        key === "icon" ? undefined : value
    );

beforeEach(() => {
    mocks.enabled.mockReturnValue(true);
    mocks.impersonating.mockResolvedValue(false);
    mocks.list.mockReset().mockResolvedValue({ items: [], nextCursor: null });
});

describe("admin feedback screen", () => {
    it("is a 404 and leaves the menu when the fork switched it off", async () => {
        mocks.enabled.mockReturnValue(false);

        await expect(FeedbackPage()).rejects.toThrow("NEXT_NOT_FOUND");
        expect(menuUrls()).not.toContain("/admin/feedback");
    });

    it("sits in the menu and prefetches the first page", async () => {
        await FeedbackPage();

        expect(menuUrls()).toContain("/admin/feedback");
        expect(mocks.list).toHaveBeenCalledTimes(1);
    });

    it("skips the prefetch while impersonating", async () => {
        mocks.impersonating.mockResolvedValue(true);

        await FeedbackPage();

        expect(mocks.list).not.toHaveBeenCalled();
    });
});

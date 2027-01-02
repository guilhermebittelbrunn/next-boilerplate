import { globalTranslations } from "@repo/internationalization/translations/global";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, accessMock, formPropsMock } = vi.hoisted(() => ({
    envMock: {
        NEXT_PUBLIC_API_URL: "http://localhost:3002",
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: "true",
    },
    accessMock: vi.fn(),
    formPropsMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/shared/lib/signUpAccess", () => ({
    loadSignUpAccess: () => accessMock(),
}));
vi.mock("@repo/internationalization/server", () => ({
    getTranslations: () => Promise.resolve(globalTranslations.en),
}));
vi.mock("@/app/[locale]/sign-up/components/sign-up-form", () => ({
    SignUpForm: (props: unknown) => {
        formPropsMock(props);
        return null;
    },
}));

const { default: SignUp } = await import("@/app/[locale]/sign-up/page");

const copy = globalTranslations.en.apps.web.pages.signUp.access;

const renderPage = async () =>
    renderToString(await SignUp({ params: Promise.resolve({ locale: "en" }) }));

beforeEach(() => {
    vi.clearAllMocks();
    envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "true";
    vi.stubEnv("NEXT_PUBLIC_API_URL", envMock.NEXT_PUBLIC_API_URL);
});
afterEach(() => {
    vi.unstubAllEnvs();
});

describe("web sign-up page by access mode", () => {
    it.each([
        ["open", false, null],
        ["invite", true, "/en#waitlist"],
    ])(
        "renders the form in %s mode",
        async (mode, inviteOnly, waitlistHref) => {
            accessMock.mockResolvedValue({ mode, waitlist: true });

            await renderPage();

            expect(formPropsMock).toHaveBeenCalledWith({
                available: true,
                inviteOnly,
                waitlistHref,
            });
        }
    );

    it("renders no form when closed", async () => {
        accessMock.mockResolvedValue({ mode: "closed", waitlist: true });

        const html = await renderPage();

        expect(formPropsMock).not.toHaveBeenCalled();
        expect(html).toContain(copy.closedTitle);
        expect(html).toContain('href="/en/sign-in"');
        expect(html).toContain('href="/en#waitlist"');
        expect(html).not.toContain("<form");
        expect(html).not.toContain("<input");
    });

    it.each([
        ["the API has no waitlist", false, "true"],
        ["the landing is not in pre-launch", true, ""],
    ])("offers no waitlist when %s", async (_case, waitlist, prelaunch) => {
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = prelaunch;
        accessMock.mockResolvedValue({ mode: "closed", waitlist });

        await expect(renderPage()).resolves.not.toContain("#waitlist");
    });
});

// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, accessMock, formPropsMock } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_WEB_URL: "" },
    accessMock: vi.fn(),
    formPropsMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/lib/server/signUpAccess", () => ({
    readSignUpAccess: () => accessMock(),
}));
vi.mock("@repo/internationalization/server", () => ({
    getTranslations: () => Promise.resolve(globalTranslations.en),
}));
vi.mock(
    "@/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient",
    () => ({
        default: (props: unknown) => {
            formPropsMock(props);
            return null;
        },
    })
);

const { default: SignUp } = await import(
    "@/app/[locale]/(unauthenticated)/sign-up/page"
);

const copy = globalTranslations.en.apps.app.pages.signUp.access;
const LANDING = "https://landing.example.com";

async function renderPage(redirect?: string) {
    render(
        await SignUp({
            params: Promise.resolve({ locale: "en" }),
            searchParams: Promise.resolve({ redirect }),
        })
    );
}

const hrefOf = (name: string) =>
    screen.queryByRole("link", { name })?.getAttribute("href") ?? null;

beforeEach(() => {
    vi.clearAllMocks();
    envMock.NEXT_PUBLIC_WEB_URL = LANDING;
});
afterEach(() => {
    cleanup();
});

describe("app sign-up page by access mode", () => {
    it.each([
        ["open", false, null],
        ["invite", true, `${LANDING}/en#waitlist`],
    ])(
        "renders the form in %s mode",
        async (mode, inviteOnly, waitlistHref) => {
            accessMock.mockResolvedValue({ mode, waitlist: true });

            await renderPage();

            expect(formPropsMock).toHaveBeenCalledWith({
                inviteOnly,
                redirect: null,
                waitlistHref,
            });
        }
    );

    it("renders no form when closed, and keeps the redirect", async () => {
        accessMock.mockResolvedValue({ mode: "closed", waitlist: true });

        await renderPage("/en/invite?token=abc");

        expect(formPropsMock).not.toHaveBeenCalled();
        expect(
            screen.getByRole("heading", { level: 1, name: copy.closedTitle })
        ).toBeTruthy();
        expect(hrefOf(copy.closedSignIn)).toBe(
            `/en/sign-in?redirect=${encodeURIComponent("/en/invite?token=abc")}`
        );
        expect(hrefOf(copy.joinWaitlist)).toBe(`${LANDING}/en#waitlist`);
    });

    it.each([
        ["the waitlist is off", false, LANDING],
        ["the landing has no address", true, ""],
    ])("offers no waitlist when %s", async (_case, waitlist, url) => {
        envMock.NEXT_PUBLIC_WEB_URL = url;
        accessMock.mockResolvedValue({ mode: "closed", waitlist });

        await renderPage();

        expect(hrefOf(copy.joinWaitlist)).toBeNull();
    });
});

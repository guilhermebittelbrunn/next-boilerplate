import { removeCookie, setCookie } from "@repo/shared/utils/helpers/cookies";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveAnnouncement } from "@/lib/server/activeAnnouncement";
import { AnnouncementBanner } from "@/shared/components/announcements/AnnouncementBanner";
import { DISMISSED_ANNOUNCEMENTS_COOKIE } from "@/shared/lib/dismissedAnnouncements";

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "en" }),
    usePathname: () => "/en",
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@repo/internationalization/client", async () => {
    const { globalTranslations } = await import(
        "@repo/internationalization/translations/global"
    );
    return {
        getDictionary: () => ({
            locale: "en",
            dictionary: globalTranslations.en,
        }),
    };
});

vi.mock("next/link", () => ({
    default: ({ children, ...props }: ComponentProps<"a">) => (
        <a data-client-navigation="true" {...props}>
            {children}
        </a>
    ),
}));

const LEARN_MORE = /Learn more/;
const ONE_MINUTE_MS = 60_000;

const announcement = (
    patch: Partial<ActiveAnnouncement> = {}
): ActiveAnnouncement => ({
    dismissKey: "0000000000000001",
    level: "warning",
    text: "Maintenance on Saturday",
    locale: "en",
    linkUrl: null,
    endsAt: "2099-01-01T00:00:00.000Z",
    expiresInMs: ONE_MINUTE_MS,
    ...patch,
});

const show = (patch?: Partial<ActiveAnnouncement>) =>
    render(<AnnouncementBanner announcement={announcement(patch)} />);

const learnMore = () => screen.queryByRole("link", { name: LEARN_MORE });

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    removeCookie(DISMISSED_ANNOUNCEMENTS_COOKIE);
});

describe("AnnouncementBanner", () => {
    it("is a named region that says the level in words", () => {
        show();

        const region = screen.getByRole("region", { name: "Announcement" });
        expect(region.textContent).toContain("Attention");
        expect(learnMore()).toBeNull();
    });

    it("closing writes the cookie and moves focus to the confirmation", () => {
        show();

        fireEvent.click(
            screen.getByRole("button", { name: "Close announcement" })
        );

        expect(document.cookie).toContain(
            `${DISMISSED_ANNOUNCEMENTS_COOKIE}=0000000000000001`
        );
        expect(document.activeElement?.textContent).toBe("Announcement closed");
        expect(screen.queryByRole("region")).toBeNull();
    });

    it("stays closed when it mounts again with the same props", () => {
        setCookie(
            DISMISSED_ANNOUNCEMENTS_COOKIE,
            announcement().dismissKey,
            60
        );

        show();

        expect(screen.queryByRole("region")).toBeNull();
        expect(screen.queryByText("Announcement closed")).toBeNull();
    });

    it("hydrates the server markup before honouring the cookie", () => {
        const banner = <AnnouncementBanner announcement={announcement()} />;
        const container = document.body.appendChild(
            document.createElement("div")
        );
        container.innerHTML = renderToString(banner);
        setCookie(
            DISMISSED_ANNOUNCEMENTS_COOKIE,
            announcement().dismissKey,
            60
        );
        const onRecoverableError = vi.fn();

        render(banner, { container, hydrate: true, onRecoverableError });

        expect(onRecoverableError).not.toHaveBeenCalled();
        expect(screen.queryByRole("region")).toBeNull();
    });

    it("leaves on its own when the window ends", () => {
        show();

        act(() => {
            vi.advanceTimersByTime(ONE_MINUTE_MS);
        });

        expect(screen.queryByRole("region")).toBeNull();
    });

    it("stays hidden when it mounts again after the window ended", () => {
        const cached = announcement();
        const { unmount } = render(
            <AnnouncementBanner announcement={cached} />
        );
        unmount();
        vi.advanceTimersByTime(ONE_MINUTE_MS);

        render(<AnnouncementBanner announcement={cached} />);

        expect(screen.queryByRole("region")).toBeNull();
    });

    it("keeps the original deadline when it mounts again", () => {
        const cached = announcement();
        const { unmount } = render(
            <AnnouncementBanner announcement={cached} />
        );
        unmount();
        vi.advanceTimersByTime(ONE_MINUTE_MS / 2);

        render(<AnnouncementBanner announcement={cached} />);
        expect(screen.getByRole("region")).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(ONE_MINUTE_MS / 2);
        });

        expect(screen.queryByRole("region")).toBeNull();
    });

    it("stays when the end is further than a timer can count", () => {
        show({ expiresInMs: Number.MAX_SAFE_INTEGER });

        act(() => {
            vi.advanceTimersByTime(ONE_MINUTE_MS);
        });

        expect(screen.getByRole("region")).toBeTruthy();
    });

    it("keeps an internal link in the reader's language", () => {
        show({ linkUrl: "/account" });

        expect(learnMore()?.getAttribute("href")).toBe("/en/account");
        expect(learnMore()?.getAttribute("target")).toBeNull();
    });

    it("navigates inside the panel without reloading the page", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        show({ linkUrl: "/account" });

        expect(learnMore()?.dataset.clientNavigation).toBe("true");
        vi.unstubAllEnvs();
    });

    it("loads the whole page for a landing path in the single layout", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        show({ linkUrl: "/pricing" });

        expect(learnMore()?.getAttribute("href")).toBe("/en/pricing");
        expect(learnMore()?.dataset.clientNavigation).toBeUndefined();
        vi.unstubAllEnvs();
    });

    it("opens an external link in a new tab", () => {
        show({ linkUrl: "https://status.example.com" });

        expect(learnMore()?.getAttribute("target")).toBe("_blank");
        expect(learnMore()?.getAttribute("rel")).toBe("noopener noreferrer");
    });

    it("renders no link for an unsafe address", () => {
        show({ linkUrl: "javascript:alert(1)" });

        expect(learnMore()).toBeNull();
    });

    it("marks the language of a fallback text only", () => {
        const { unmount } = show();
        expect(
            screen.getByText("Maintenance on Saturday").getAttribute("lang")
        ).toBeNull();
        unmount();

        show({ locale: "pt-br" });
        expect(
            screen.getByText("Maintenance on Saturday").getAttribute("lang")
        ).toBe("pt-br");
    });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { panelMock, enabledMock } = vi.hoisted(() => ({
    panelMock: vi.fn(),
    enabledMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock("@repo/shared/utils/helpers/feedback", () => ({
    isFeedbackEnabled: () => enabledMock(),
}));
vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: null, signOut: { mutate: vi.fn() } }),
}));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: undefined }),
}));
vi.mock("@repo/analytics/consent-context", () => ({
    useCookieConsent: () => ({ available: false, openPreferences: vi.fn() }),
}));

const ProfileDropdown = (await import("@/shared/components/ui/ProfileDropdown"))
    .default;
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const label =
    globalTranslations["pt-br"].apps.app.shared.profileDropdown.sendFeedback;

async function menuTexts(panel: {
    profileKind: string;
    isImpersonating: boolean;
}) {
    panelMock.mockReturnValue(panel);
    render(<ProfileDropdown />);
    // Radix opens the menu on `pointerdown`, which jsdom's `click` does not emit.
    fireEvent.pointerDown(screen.getByRole("button"), {
        button: 0,
        ctrlKey: false,
    });
    const items = await screen.findAllByRole("menuitem");
    return items.map((item) => item.textContent);
}

beforeEach(() => enabledMock.mockReturnValue(true));
afterEach(cleanup);

describe("ProfileDropdown feedback item", () => {
    it.each([
        ["a common user", "common", false],
        ["an impersonating admin", "admin", true],
    ])("shows for %s", async (_who, profileKind, isImpersonating) => {
        expect(await menuTexts({ profileKind, isImpersonating })).toContain(
            label
        );
    });

    it("hides for an admin on their own panel", async () => {
        expect(
            await menuTexts({ profileKind: "admin", isImpersonating: false })
        ).not.toContain(label);
    });

    it("hides when the fork switched it off", async () => {
        enabledMock.mockReturnValue(false);

        expect(
            await menuTexts({ profileKind: "common", isImpersonating: false })
        ).not.toContain(label);
    });
});

import { getDictionary } from "@repo/internationalization/client";
import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountMock } = vi.hoisted(() => ({ accountMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: accountMock() }),
}));
vi.mock("@/shared/providers/UnsavedChangesProvider", () => ({
    useGuardedLinkNavigate: () => () => vi.fn(),
}));

const { EmailDeliveryNotice } = await import(
    "@/shared/components/ui/EmailDeliveryNotice"
);

const copy = getDictionary().dictionary.apps.app.shared.emailDelivery;
const EMAIL = "user+$&@example.com";

const account = (providerId: string, marked = true) => ({
    email: EMAIL,
    providerData: [{ providerId }],
    ...(marked
        ? { emailDeliveryIssue: { reason: "bounced", reportedAt: "x" } }
        : {}),
});

beforeEach(() => {
    cleanup();
    accountMock.mockReset();
});

describe("EmailDeliveryNotice", () => {
    it.each([
        ["while the account loads", undefined],
        ["for an account without an issue", account("password", false)],
    ])("renders nothing %s", (_label, data) => {
        accountMock.mockReturnValue(data);

        const { container } = render(<EmailDeliveryNotice />);

        expect(container.innerHTML).toBe("");
    });

    it("names the address literally and links to the profile, without interrupting", () => {
        accountMock.mockReturnValue(account("password"));

        render(<EmailDeliveryNotice />);

        const notice = screen.getByRole("region", { name: copy.regionLabel });
        expect(notice.textContent).toContain(EMAIL);
        expect(
            screen.getByRole("link", { name: copy.changeEmail })
        ).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("offers to view the address on an account without a password", () => {
        accountMock.mockReturnValue(account("google.com"));

        render(<EmailDeliveryNotice />);

        expect(screen.getByRole("link", { name: copy.viewEmail })).toBeTruthy();
    });
});

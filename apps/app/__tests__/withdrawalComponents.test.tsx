import type { WithdrawalDTO, WithdrawalOptionDTO } from "@repo/sdk/src/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { brandMock } = vi.hoisted(() => ({ brandMock: vi.fn() }));

vi.mock("@repo/next-config/brand", () => ({ getBrand: () => brandMock() }));

const { WithdrawalDialog } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/WithdrawalDialog"
);
const { AccountWithdrawalsSection } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountWithdrawalsSection"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const copy =
    globalTranslations["pt-br"].apps.app.pages.common.account.billing
        .withdrawals;

const OPTION: WithdrawalOptionDTO = {
    targetId: "cs_1",
    kind: "purchase",
    name: "Pacote",
    amount: 4900,
    currency: "brl",
    lastDay: "2027-01-05T12:00:00.000Z",
    credits: null,
    creditsSpent: false,
    hasLaterCharges: false,
};

const WITHDRAWAL: WithdrawalDTO = {
    targetId: "cs_1",
    kind: "purchase",
    name: "Pacote",
    amount: 4900,
    currency: "brl",
    requestedAt: "2026-12-29T12:00:00.000Z",
    refundStatus: "requested",
};

function dialog(option: Partial<WithdrawalOptionDTO>, pending = false) {
    const onConfirm = vi.fn();
    render(
        <WithdrawalDialog
            name="Pacote"
            onClose={vi.fn()}
            onConfirm={onConfirm}
            onRestoreFocus={vi.fn()}
            open
            option={{ ...OPTION, ...option }}
            pending={pending}
        />
    );
    return { onConfirm };
}

const confirmButton = () =>
    screen.queryByRole("button", { name: copy.dialog.confirm });

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("WithdrawalDialog", () => {
    it.each([
        ["purchase", {}, copy.dialog.losesPurchase],
        [
            "pack",
            { credits: 100 },
            copy.dialog.losesCredits.replace("{count}", "100"),
        ],
        [
            "subscription",
            { kind: "subscription" as const },
            copy.dialog.losesSubscription,
        ],
    ])("says what a %s loses", (_label, option, text) => {
        brandMock.mockReturnValue({});
        const { onConfirm } = dialog(option);

        expect(screen.getByText(text)).toBeTruthy();
        expect(screen.queryByText(copy.dialog.laterCharges)).toBeNull();
        fireEvent.click(confirmButton() as HTMLElement);
        expect(onConfirm).toHaveBeenCalledWith("cs_1");
    });

    it("does not send a second time while the first is pending", () => {
        brandMock.mockReturnValue({});
        const { onConfirm } = dialog({}, true);

        const button = screen.getByRole("button", {
            name: new RegExp(copy.dialog.confirm),
        });
        fireEvent.click(button);
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it.each([
        ["help@example.com", "mailto:help@example.com"],
        [undefined, null],
    ])("explains spent credits with support %s", (supportEmail, href) => {
        brandMock.mockReturnValue({ supportEmail });
        dialog({ credits: 100, creditsSpent: true });

        expect(screen.getByText(copy.spent.description)).toBeTruthy();
        expect(confirmButton()).toBeNull();
        expect(screen.queryByRole("link")?.getAttribute("href") ?? null).toBe(
            href
        );
    });
});

describe("AccountWithdrawalsSection", () => {
    function section(
        withdrawal: Partial<WithdrawalDTO> | null,
        disabled = false
    ) {
        brandMock.mockReturnValue({ supportEmail: "help@example.com" });
        const onRetry = vi.fn();
        const view = render(
            <AccountWithdrawalsSection
                disabled={disabled}
                onRetry={onRetry}
                retryingTargetId={null}
                titleRef={createRef()}
                withdrawals={
                    withdrawal ? [{ ...WITHDRAWAL, ...withdrawal }] : []
                }
            />
        );
        return { onRetry, view };
    }

    it("renders nothing without a withdrawal", () => {
        expect(section(null).view.container.innerHTML).toBe("");
    });

    it("offers to try again while no refund exists", () => {
        const { onRetry } = section({});

        fireEvent.click(screen.getByRole("button"));
        expect(onRetry).toHaveBeenCalledWith("cs_1");
    });

    it("locks the retry while impersonating", () => {
        section({}, true);

        expect(screen.getByRole("button")).toHaveProperty("disabled", true);
    });

    it.each(["failed", "canceled"] as const)(
        "points a %s refund to support",
        (refundStatus) => {
            section({ refundStatus });

            expect(screen.getByText(copy.status[refundStatus])).toBeTruthy();
            expect(screen.getByRole("link")).toBeTruthy();
            expect(screen.queryByRole("button")).toBeNull();
        }
    );
});

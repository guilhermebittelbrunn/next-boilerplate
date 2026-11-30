import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { exportMutateMock, deleteMutateMock } = vi.hoisted(() => ({
    exportMutateMock: vi.fn(),
    deleteMutateMock: vi.fn(),
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));

vi.mock("@/shared/lib/privacyPolicyUrl", () => ({
    privacyPolicyUrl: () => null,
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountDataRights",
    () => ({
        useAccountDataRights: () => ({
            exportDataMutation: { mutate: exportMutateMock, isPending: false },
            deleteAccountMutation: {
                mutate: deleteMutateMock,
                isPending: false,
            },
        }),
    })
);

const { ConfirmEmailDataRights } = await import(
    "@/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailDataRights"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const dataRightsCopy =
    globalTranslations["pt-br"].apps.app.pages.emailVerification.code
        .dataRights;
const privacyCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.privacy;

function openSection() {
    fireEvent.click(
        screen.getByRole("button", { name: dataRightsCopy.toggle })
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(cleanup);

describe("ConfirmEmailDataRights", () => {
    it("starts closed, with export and deletion out of sight", () => {
        render(<ConfirmEmailDataRights />);

        const toggle = screen.getByRole("button", {
            name: dataRightsCopy.toggle,
        });
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        expect(
            screen.queryByRole("button", { name: privacyCopy.export.action })
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: privacyCopy.delete.action })
        ).toBeNull();
    });

    it("shows export and password deletion once opened", () => {
        render(<ConfirmEmailDataRights />);
        openSection();

        expect(
            screen
                .getByRole("button", { name: dataRightsCopy.toggle })
                .getAttribute("aria-expanded")
        ).toBe("true");
        expect(screen.getByText(dataRightsCopy.description)).toBeTruthy();
        expect(
            screen.getByRole("button", { name: privacyCopy.delete.action })
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole("button", { name: privacyCopy.export.action })
        );
        expect(exportMutateMock).toHaveBeenCalledTimes(1);
    });
});

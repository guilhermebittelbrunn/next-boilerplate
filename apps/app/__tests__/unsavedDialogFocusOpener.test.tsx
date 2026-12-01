import { globalTranslations } from "@repo/internationalization/translations/global";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    pushMock,
    panelMock,
    useAuthMock,
    useMyAccountMock,
    unreadCountMock,
    listMock,
} = vi.hoisted(() => ({
    pushMock: vi.fn(),
    panelMock: vi.fn(),
    useAuthMock: vi.fn(),
    useMyAccountMock: vi.fn(),
    unreadCountMock: vi.fn(),
    listMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock }),
}));

// next/link only calls onNavigate when an app router is mounted; without one it leaves
// the click to the browser. This stand-in keeps the same contract for unmodified clicks.
vi.mock("next/link", () => ({
    default: ({
        children,
        href,
        onClick,
        onNavigate,
        ...rest
    }: ComponentProps<"a"> & {
        onNavigate?: (event: { preventDefault: () => void }) => void;
    }) => (
        <a
            href={href}
            {...rest}
            onClick={(event) => {
                onClick?.(event);
                event.preventDefault();
                onNavigate?.({ preventDefault: vi.fn() });
            }}
        >
            {children}
        </a>
    ),
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock("@repo/auth/provider", () => ({ default: () => useAuthMock() }));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => useMyAccountMock(),
}));
vi.mock("@/shared/hooks/useUnreadNotificationsCount", () => ({
    useUnreadNotificationsCount: () => unreadCountMock(),
}));
vi.mock("@/shared/hooks/useListNotifications", () => ({
    useListNotifications: () => listMock(),
}));
vi.mock("@/shared/hooks/useNotificationActions", () => ({
    useNotificationActions: () => ({
        markRead: { mutate: vi.fn(), isPending: false },
        markAllRead: { mutate: vi.fn(), isPending: false },
    }),
}));
vi.mock("@/shared/lib/formatDisplayDateTime", () => ({
    useFormatDisplayDateTime: () => (value: string) => value,
}));

const { UnsavedChangesProvider } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const { useUnsavedChangesGuard } = await import(
    "@/shared/hooks/useUnsavedChangesGuard"
);
const ProfileDropdown = (await import("@/shared/components/ui/ProfileDropdown"))
    .default;
const NotificationsBell = (
    await import("@/shared/components/notifications/NotificationsBell")
).default;

const appCopy = globalTranslations["pt-br"].apps.app.shared;
const BELL_NAME = /^Notifica/;

function DirtyProbe() {
    useUnsavedChangesGuard(true);
    return null;
}

function renderDirty(children: React.ReactNode) {
    return render(
        <UnsavedChangesProvider>
            <DirtyProbe />
            {children}
        </UnsavedChangesProvider>
    );
}

async function stayAndWaitForClose() {
    fireEvent.click(
        await screen.findByRole("button", { name: appCopy.unsavedChanges.stay })
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
}

beforeEach(() => {
    vi.clearAllMocks();
    panelMock.mockReturnValue({ isImpersonating: false });
    useAuthMock.mockReturnValue({
        user: { displayName: "Ana", email: "ana@example.com" },
        signOut: { mutate: vi.fn() },
    });
    useMyAccountMock.mockReturnValue({ data: undefined });
    unreadCountMock.mockReturnValue({ count: 1 });
    listMock.mockReturnValue({
        data: [
            {
                id: "n1",
                userId: "p1",
                type: "subscriptionPaymentPending",
                params: {},
                readAt: null,
                expiresAt: null,
                createdAt: "2026-10-20T12:00:00.000Z",
                updatedAt: "2026-10-20T12:00:00.000Z",
                deletedAt: null,
            },
        ],
        isLoading: false,
        error: null,
        refetch: vi.fn(),
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
    });
});

describe("diálogo de alterações não salvas — foco quando a origem some", () => {
    it("aberto por Minha conta: o foco volta ao gatilho do menu do perfil", async () => {
        renderDirty(<ProfileDropdown />);
        const trigger = screen.getByRole("button", {
            name: appCopy.profileDropdown.triggerLabel,
        });
        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        const accountLink = await screen.findByRole("menuitem", {
            name: appCopy.profileDropdown.myAccount,
        });
        accountLink.focus();

        fireEvent.click(accountLink);
        expect(await screen.findByRole("alertdialog")).toBeTruthy();
        await stayAndWaitForClose();

        await waitFor(() => expect(document.activeElement).toBe(trigger));
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("aberto por um item de notificação: o foco volta ao sino", async () => {
        renderDirty(<NotificationsBell />);
        const bell = screen.getByRole("button", { name: BELL_NAME });
        fireEvent.click(bell);
        const notificationLink = await screen.findByRole("link", {
            name: appCopy.notifications.types.subscriptionPaymentPending.title,
        });
        notificationLink.focus();

        fireEvent.click(notificationLink);
        expect(await screen.findByRole("alertdialog")).toBeTruthy();
        await stayAndWaitForClose();

        await waitFor(() => expect(document.activeElement).toBe(bell));
        expect(pushMock).not.toHaveBeenCalled();
    });
});

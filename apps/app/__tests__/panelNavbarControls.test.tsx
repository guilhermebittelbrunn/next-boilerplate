import { UserRoleLevel } from "@repo/auth/types";
import type { UserWithAuthDTO } from "@repo/sdk/src/types";
import { fireEvent, render, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProfileKind } from "@/shared/lib/authRequestHeaders";

const {
    errorAlertMock,
    findFirstCommonUserMock,
    myAccountMock,
    panelMock,
    reloadMock,
    setImpersonatedUserMock,
    setPanelEnvironmentMock,
} = vi.hoisted(() => ({
    errorAlertMock: vi.fn(),
    findFirstCommonUserMock: vi.fn(),
    myAccountMock: vi.fn(),
    panelMock: vi.fn(),
    reloadMock: vi.fn(),
    setImpersonatedUserMock: vi.fn(),
    setPanelEnvironmentMock: vi.fn(),
}));

vi.mock("@/shared/hooks/useListUsers", () => ({
    findFirstCommonUser: () => findFirstCommonUserMock(),
}));
vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: myAccountMock() }),
}));
vi.mock("@/shared/stores/panelStore", () => ({
    usePanelState: (select: (state: { sdkAuthorized: boolean }) => unknown) =>
        select({ sdkAuthorized: true }),
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock }),
}));
// The picker has its own tests; it fetches nothing until opened.
vi.mock("@/shared/components/ui/UserPicker", () => ({
    UserPicker: ({
        label,
        placeholder,
        selectedLabel,
        onSelect,
        isSelected,
    }: {
        label: string;
        placeholder: string;
        selectedLabel: string | null;
        onSelect: (user: unknown) => void;
        isSelected: (user: unknown) => boolean;
    }) => (
        <div
            data-aria-label={label}
            data-placeholder={placeholder}
            data-testid="select"
            data-value={users.find(isSelected)?.reference_id ?? ""}
        >
            <output>{selectedLabel}</output>
            {users.map((user) => (
                <button
                    data-value={user.reference_id}
                    key={user.reference_id}
                    onClick={() => onSelect(user)}
                    type="button"
                >
                    {user.displayName}
                </button>
            ))}
        </div>
    ),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock("next/navigation", () => ({ useParams: () => ({ locale: "pt-br" }) }));
vi.mock("@repo/design-system/components/ui/popover", () => {
    const Passthrough = ({ children }: { children?: ReactNode }) => (
        <div data-testid="popover">{children}</div>
    );
    return {
        Popover: Passthrough,
        PopoverContent: Passthrough,
        PopoverTrigger: Passthrough,
    };
});
vi.mock("@repo/internationalization/client", () => {
    const navbar = {
        environmentLabel: "Ambiente",
        environmentAdmin: "Administração",
        environmentCommon: "Painel do usuário",
        environmentCommonSingle: "Área do usuário",
        actingAsUserLabel: "Atuando como",
        selectUserPlaceholder: "Selecione o usuário",
        noCommonUsers: "Sem usuário comum",
    };
    const response = {
        locale: "pt-br",
        dictionary: { apps: { app: { pages: { navbar } } } },
    };
    return {
        getDictionary: () => response,
        getDictionaryForLocale: () => response,
    };
});
vi.mock(
    "@repo/design-system/components/ui/select",
    () => import("@repo/design-system/components/ui")
);
vi.mock("@repo/design-system/components/ui", () => ({
    Select: ({
        options,
        value,
        placeholder,
        onValueChange,
        "aria-label": ariaLabel,
    }: {
        options: { value: string; label: string }[];
        value?: string;
        placeholder?: string;
        onValueChange?: (value: string) => void;
        "aria-label"?: string;
    }): ReactElement => (
        <div
            data-aria-label={ariaLabel ?? ""}
            data-placeholder={placeholder ?? ""}
            data-testid="select"
            data-value={value ?? ""}
        >
            {options.map((option) => (
                <button
                    data-value={option.value}
                    key={option.value}
                    onClick={() => onValueChange?.(option.value)}
                    type="button"
                >
                    {option.label}
                </button>
            ))}
        </div>
    ),
}));

const PanelNavbarControls = (
    await import("@/shared/components/ui/PanelNavbarControls")
).default;

type CommonUser = Pick<
    UserWithAuthDTO,
    "reference_id" | "displayName" | "email"
>;

const users: CommonUser[] = [
    { reference_id: "uid-alice", displayName: "Alice", email: "a@b.c" },
    { reference_id: "uid-bruno", displayName: "Bruno", email: "b@b.c" },
];

function givenPanel(panel: {
    profileKind: ProfileKind | null;
    panelRequestRole: UserRoleLevel;
    impersonatedFirebaseUid?: string | null;
    impersonatedLabel?: string | null;
}) {
    panelMock.mockReturnValue({
        impersonatedFirebaseUid: null,
        impersonatedLabel: null,
        ...panel,
        setImpersonatedUser: setImpersonatedUserMock,
        setPanelEnvironment: setPanelEnvironmentMock,
    });
}

const selectsIn = (root: Element | null) =>
    Array.from(
        root?.querySelectorAll<HTMLElement>('[data-testid="select"]') ?? []
    );

function renderControls() {
    const { container } = render(<PanelNavbarControls />);
    const [mobileLayout, desktopLayout] = Array.from(container.children);
    return {
        container,
        mobileLayout,
        mobileSelects: selectsIn(mobileLayout ?? null),
        selects: selectsIn(desktopLayout ?? null),
    };
}

function pickOption(root: HTMLElement, value: string) {
    const option = root.querySelector<HTMLElement>(`[data-value="${value}"]`);
    if (!option) {
        throw new Error(`option "${value}" is not rendered`);
    }
    fireEvent.click(option);
}

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    errorAlertMock.mockReset();
    findFirstCommonUserMock.mockReset();
    findFirstCommonUserMock.mockResolvedValue(users[0]);
    myAccountMock.mockReset();
    panelMock.mockReset();
    reloadMock.mockReset();
    setImpersonatedUserMock.mockReset();
    setPanelEnvironmentMock.mockReset();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: { reload: reloadMock },
        writable: true,
    });
});

describe("PanelNavbarControls", () => {
    it("renders nothing for a common user", () => {
        givenPanel({
            profileKind: "common",
            panelRequestRole: UserRoleLevel.COMMON,
        });

        const { container, selects } = renderControls();

        expect(container.firstChild).toBe(null);
        expect(selects).toHaveLength(0);
        expect(setImpersonatedUserMock).not.toHaveBeenCalled();
    });

    it("renders only the environment switcher for an admin in the admin panel", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { container, selects } = renderControls();

        expect(selects).toHaveLength(1);
        expect(selects[0].getAttribute("data-value")).toBe(UserRoleLevel.ADMIN);
        expect(selects[0].getAttribute("data-aria-label")).toBe("Ambiente");
        expect(container.querySelector('[data-value="uid-alice"]')).toBe(null);
        expect(setImpersonatedUserMock).not.toHaveBeenCalled();
    });

    it("renders both controls for an admin acting as a common user", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-alice",
            impersonatedLabel: "Alice",
        });

        const { selects } = renderControls();

        expect(selects).toHaveLength(2);
        expect(selects[0].getAttribute("data-value")).toBe(
            UserRoleLevel.COMMON
        );
        expect(selects[1].getAttribute("data-value")).toBe("uid-alice");
        expect(selects[1].getAttribute("data-placeholder")).toBe(
            "Selecione o usuário"
        );
    });

    it("asks for nobody when it mounts", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        renderControls();

        expect(findFirstCommonUserMock).not.toHaveBeenCalled();
    });

    it.each([
        ["outside the first page", "uid-old", "Old account"],
        ["still listed", "uid-bruno", "Bruno"],
    ])("never replaces a saved target that is %s", (_case, uid, label) => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: uid,
            impersonatedLabel: label,
        });

        const { mobileLayout } = renderControls();

        expect(setImpersonatedUserMock).not.toHaveBeenCalled();
        expect(mobileLayout.querySelector("button")?.textContent).toContain(
            label
        );
    });

    it.each([
        [
            "the account's name",
            { reference_id: "uid-old1234567", displayName: "Old" },
            "Old",
        ],
        [
            "the start of the uid, not someone else's name",
            { reference_id: "uid-admin", displayName: "Admin" },
            "uid-old1",
        ],
    ])("falls back to %s without a saved label", (_case, account, label) => {
        myAccountMock.mockReturnValue(account);
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-old1234567",
        });

        const { mobileLayout } = renderControls();

        const trigger = mobileLayout.querySelector("button");
        expect(trigger?.textContent).toBe(label);
    });

    it("hands the picked user to the panel instead of reloading the page", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-alice",
            impersonatedLabel: "Alice",
        });

        const { selects } = renderControls();
        pickOption(selects[1], "uid-bruno");

        expect(setImpersonatedUserMock).toHaveBeenCalledWith(
            "uid-bruno",
            "Bruno"
        );
        expect(reloadMock).not.toHaveBeenCalled();
    });

    it("switches the environment with a target when entering the common panel", async () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { selects } = renderControls();
        pickOption(selects[0], UserRoleLevel.COMMON);

        await waitFor(() =>
            expect(setPanelEnvironmentMock).toHaveBeenCalledWith(
                UserRoleLevel.COMMON,
                { uid: "uid-alice", label: "Alice" }
            )
        );
        expect(reloadMock).not.toHaveBeenCalled();
    });

    it.each([
        ["nobody to act as", () => Promise.resolve(null), "Sem usuário comum"],
        [
            "a failed request",
            () => Promise.reject(new Error("offline")),
            expect.any(String),
        ],
    ])(
        "stays in the admin panel with %s and says so",
        async (_case, answer, message) => {
            findFirstCommonUserMock.mockImplementation(answer);
            givenPanel({
                profileKind: "admin",
                panelRequestRole: UserRoleLevel.ADMIN,
            });

            const { selects } = renderControls();
            pickOption(selects[0], UserRoleLevel.COMMON);

            await waitFor(() =>
                expect(errorAlertMock).toHaveBeenCalledWith(message)
            );
            expect(setPanelEnvironmentMock).not.toHaveBeenCalled();
        }
    );

    it("goes back to administration without asking for anyone", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-alice",
            impersonatedLabel: "Alice",
        });

        const { selects } = renderControls();
        pickOption(selects[0], UserRoleLevel.ADMIN);

        expect(setPanelEnvironmentMock).toHaveBeenCalledWith(
            UserRoleLevel.ADMIN
        );
        expect(findFirstCommonUserMock).not.toHaveBeenCalled();
    });

    it("names both pickers after their role, in both layouts", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-alice",
            impersonatedLabel: "Alice",
        });

        const { mobileSelects, selects } = renderControls();

        for (const layout of [mobileSelects, selects]) {
            expect(layout).toHaveLength(2);
            expect(layout[0].getAttribute("data-aria-label")).toBe("Ambiente");
            expect(layout[1].getAttribute("data-aria-label")).toBe(
                "Atuando como"
            );
            expect(layout[1].getAttribute("data-placeholder")).toBe(
                "Selecione o usuário"
            );
        }
    });

    it("swaps the layouts by breakpoint class instead of measuring the viewport", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { container } = renderControls();
        const [mobileLayout, desktopLayout] = Array.from(container.children);

        expect(mobileLayout.className).toContain("md:hidden");
        expect(desktopLayout.className).toContain("hidden");
        expect(desktopLayout.className).toContain("md:flex");
    });

    it("shows the impersonated user on the compact trigger", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-bruno",
            impersonatedLabel: "Bruno",
        });

        const { mobileLayout } = renderControls();
        const trigger = mobileLayout.querySelector("button");

        expect(trigger?.textContent).toContain("Bruno");
    });

    it("compact renders only the popover trigger, at every width, with both pickers inside", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "uid-bruno",
            impersonatedLabel: "Bruno",
        });

        const { container } = render(<PanelNavbarControls compact />);
        const layouts = Array.from(container.children);

        expect(layouts).toHaveLength(1);
        expect(layouts[0].className).not.toContain("md:hidden");
        expect(container.querySelector(".md\\:flex")).toBe(null);
        expect(
            container.querySelectorAll("button[type=button]")[0]?.textContent
        ).toContain("Bruno");
        const selects = selectsIn(layouts[0]);
        expect(
            selects.map((select) => select.getAttribute("data-aria-label"))
        ).toEqual(["Ambiente", "Atuando como"]);
    });

    it("compact caps the trigger so a long name cannot push the bar", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { container } = render(<PanelNavbarControls compact />);
        const trigger = container.querySelector("button");

        expect(trigger?.className).toContain("max-w-[min(40vw,16rem)]");
        expect(trigger?.className).not.toContain("max-w-[55vw]");
    });

    it("keeps the split trigger width when not compact", () => {
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { mobileLayout } = renderControls();

        expect(mobileLayout.querySelector("button")?.className).toContain(
            "max-w-[55vw]"
        );
    });

    it.each([
        ["single", "Área do usuário"],
        ["split", "Painel do usuário"],
        ["", "Painel do usuário"],
    ])("names the common environment for the %j layout", (layout, label) => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
        givenPanel({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
        });

        const { selects } = renderControls();

        expect(
            selects[0].querySelector(`[data-value="${UserRoleLevel.COMMON}"]`)
                ?.textContent
        ).toBe(label);
    });
});

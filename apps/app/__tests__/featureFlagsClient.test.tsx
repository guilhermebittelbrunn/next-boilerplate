import { globalTranslations } from "@repo/internationalization/translations/global";
import type { FeatureFlagDTO } from "@repo/sdk/src/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, mutateMock } = vi.hoisted(() => ({
    listMock: vi.fn(),
    mutateMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));
vi.mock("@/shared/lib/organizationMembersEnabled", () => ({
    isOrganizationMembersEnabled: () => false,
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/(hooks)/useListFeatureFlags",
    () => ({ useListFeatureFlags: () => listMock() })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/(hooks)/useUpdateFeatureFlag",
    () => ({
        useUpdateFeatureFlag: () => ({ mutate: mutateMock, isPending: false }),
    })
);
// The picker has its own tests; here only what it is handed and hands back matters.
vi.mock("@/shared/components/ui/UserPicker", () => ({
    UserPicker: ({
        label,
        selectedLabel,
        excludedIds,
        onSelect,
    }: {
        label: string;
        selectedLabel: string | null;
        excludedIds?: string[];
        onSelect: (user: unknown) => void;
    }) => {
        const users = [{ id: "profile_b", email: "b@example.com" }].filter(
            (user) => !excludedIds?.includes(user.id)
        );
        return (
            <>
                <button type="button">{label}</button>
                <select
                    data-testid="picker"
                    onChange={(event) => {
                        const user = users.find(
                            ({ id }) => id === event.target.value
                        );
                        if (user) {
                            onSelect(user);
                        }
                    }}
                    value={
                        users.find(({ email }) => email === selectedLabel)
                            ?.id ?? ""
                    }
                >
                    <option value="">-</option>
                    {users.map((user) => (
                        <option key={user.id} value={user.id}>
                            {user.email}
                        </option>
                    ))}
                </select>
            </>
        );
    },
}));

const { FeatureFlagsClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/(pages)/(home)/FeatureFlagsClient"
);

// Radix measures the hidden input of a radio inside a form, and jsdom has no observer.
vi.stubGlobal(
    "ResizeObserver",
    class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
    }
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.featureFlags;

const flag = (patch: Partial<FeatureFlagDTO> = {}): FeatureFlagDTO => ({
    key: "playgroundExample",
    mode: "selected",
    organizations: [
        { id: "org_a", ownerLabel: "a@example.com" },
        { id: "org_z", ownerLabel: null },
    ],
    defaultEnabled: false,
    reviewBy: "2999-01-01",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...patch,
});

const show = (data: FeatureFlagDTO[] | undefined, error: unknown = null) => {
    listMock.mockReturnValue({
        data,
        error,
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
    });
    render(<FeatureFlagsClient />);
};

const removeButton = (account: string) =>
    screen.getByRole("button", {
        name: copy.accounts.removeLabel.replace("{account}", account),
    });

const archived = copy.accounts.archived.replace("{id}", "org_z");
const save = () =>
    fireEvent.click(screen.getByRole("button", { name: copy.actions.save }));

beforeEach(() => {
    listMock.mockReset();
    mutateMock.mockReset();
});

describe("FeatureFlagsClient", () => {
    it("draws no form when the list could not be loaded", () => {
        show(undefined, new Error("offline"));

        expect(screen.getByRole("alert")).toBeTruthy();
        expect(screen.queryByRole("radio")).toBeNull();
    });

    it("explains where to declare the first key", () => {
        show([]);

        expect(screen.getByText(copy.empty.title)).toBeTruthy();
    });

    it("marks a key never saved and one past its review date", () => {
        show([flag({ updatedAt: null, reviewBy: "2000-01-01", mode: "off" })]);

        expect(screen.getByText(copy.badges.codeDefault)).toBeTruthy();
        expect(screen.getByText(copy.badges.reviewOverdue)).toBeTruthy();
    });

    it("sends the accounts kept and the people added", async () => {
        show([flag()]);

        fireEvent.change(screen.getByTestId("picker"), {
            target: { value: "profile_b" },
        });
        fireEvent.click(
            screen.getByRole("button", { name: copy.accounts.add })
        );
        expect(document.activeElement?.textContent).toBe(copy.accounts.label);
        fireEvent.click(removeButton(archived));
        save();

        await waitFor(() => expect(mutateMock).toHaveBeenCalled());
        expect(mutateMock.mock.calls[0]?.[0]).toEqual({
            mode: "selected",
            organizationIds: ["org_a"],
            addUserIds: ["profile_b"],
        });
    });

    it("refuses to save while a chosen person has not been added", async () => {
        show([flag()]);
        const choose = () =>
            fireEvent.change(screen.getByTestId("picker"), {
                target: { value: "profile_b" },
            });
        const pending = () => screen.queryByText(copy.validations.pickPending);

        choose();
        screen.getByRole("button", { name: copy.actions.save }).focus();
        save();
        await waitFor(() => expect(pending()).toBeTruthy());
        expect(document.activeElement?.textContent).toBe(copy.accounts.label);
        expect(mutateMock).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole("button", { name: copy.accounts.clear })
        );
        expect(pending()).toBeNull();
        expect(document.activeElement?.textContent).toBe(copy.accounts.label);

        choose();
        save();
        await waitFor(() => expect(pending()).toBeTruthy());
        fireEvent.click(
            screen.getByRole("button", { name: copy.accounts.add })
        );
        expect(pending()).toBeNull();
        save();

        await waitFor(() => expect(mutateMock).toHaveBeenCalled());
        expect(mutateMock.mock.calls[0]?.[0]).toMatchObject({
            addUserIds: ["profile_b"],
        });
    });

    it("saves another mode with a person still chosen", async () => {
        show([flag()]);

        fireEvent.change(screen.getByTestId("picker"), {
            target: { value: "profile_b" },
        });
        fireEvent.click(screen.getByRole("radio", { name: copy.mode.off }));
        save();

        await waitFor(() => expect(mutateMock).toHaveBeenCalled());
        expect(mutateMock.mock.calls[0]?.[0]).toEqual({ mode: "off" });
    });

    it("keeps the chosen person while the admin looks at another mode", () => {
        show([flag()]);
        const picker = () => screen.getByTestId("picker") as HTMLSelectElement;

        fireEvent.change(picker(), { target: { value: "profile_b" } });
        fireEvent.click(screen.getByRole("radio", { name: copy.mode.off }));
        fireEvent.click(
            screen.getByRole("radio", { name: copy.mode.selected })
        );

        expect(picker().value).toBe("profile_b");
    });

    it("moves focus to the next row, then to the picker, and blocks an empty list", async () => {
        show([flag()]);

        fireEvent.click(removeButton("a@example.com"));
        expect(document.activeElement).toBe(removeButton(archived));

        fireEvent.click(removeButton(archived));
        expect(document.activeElement?.textContent).toBe(copy.accounts.label);

        screen.getByRole("button", { name: copy.actions.save }).focus();
        save();
        await waitFor(() =>
            expect(
                screen.getByText(copy.validations.accountsRequired)
            ).toBeTruthy()
        );
        expect(document.activeElement?.textContent).toBe(copy.accounts.label);
        expect(mutateMock).not.toHaveBeenCalled();
    });
});

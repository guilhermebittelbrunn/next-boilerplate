import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUserMock, pickerUsers } = vi.hoisted(() => ({
    findUserMock: vi.fn(),
    pickerUsers: [
        {
            id: "p2",
            email: "cliente@example.com",
            displayName: "Cliente",
        },
        { id: "p3", email: null, displayName: null },
    ],
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useFindUserById",
    () => ({
        useFindUserById: (id: string | undefined) => ({
            data: findUserMock(id),
        }),
    })
);

// The picker has its own tests; here only what it is handed and hands back matters.
vi.mock("@/shared/components/ui/UserPicker", () => ({
    UserPicker: ({
        selectedLabel,
        onSelect,
        clearOption,
    }: {
        selectedLabel: string | null;
        onSelect: (user: unknown) => void;
        clearOption: { label: string; onSelect: () => void };
    }) => (
        <div>
            <output data-testid="picked">{selectedLabel}</output>
            <button onClick={clearOption.onSelect} type="button">
                {`option:${clearOption.label}`}
            </button>
            {pickerUsers.map((user) => (
                <button
                    key={user.id}
                    onClick={() => onSelect(user)}
                    type="button"
                >
                    {`option:${user.id}`}
                </button>
            ))}
        </div>
    ),
}));

/**
 * The two primitives are replaced by plain form controls: what is under test is the
 * filter's own contract — which options it offers, what it hands to the listing and what
 * "Clear" puts back — not the popover and the combobox, which have their own tests.
 */
vi.mock("@repo/design-system/components/ui/select", () => ({
    Select: ({
        value,
        onValueChange,
        options,
    }: {
        value?: string;
        onValueChange?: (next: string) => void;
        options: { value: string; label: string }[];
    }) => (
        <select
            data-testid="level-select"
            onChange={(event) => onValueChange?.(event.target.value)}
            value={value ?? ""}
        >
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    ),
}));

vi.mock("@repo/design-system/components/ui/date-input", () => ({
    DateInput: ({
        label,
        value,
        onChange,
    }: {
        label?: string;
        value?: string;
        onChange?: (next: string) => void;
    }) => (
        <input
            aria-label={label}
            onChange={(event) => onChange?.(event.target.value)}
            value={value ?? ""}
        />
    ),
}));

const { AuditFilters } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(components)/AuditFilters"
);

const filtersCopy =
    globalTranslations["pt-br"].apps.app.pages.admin.auditTrail.filters;
const levelLabels =
    globalTranslations["pt-br"].apps.app.pages.admin.auditTrail.list
        .levelLabels;

function renderFilters(initialUserId?: string) {
    const onApply = vi.fn();
    render(<AuditFilters initialUserId={initialUserId} onApply={onApply} />);
    return onApply;
}

function chooseUser(id: string) {
    fireEvent.click(screen.getByRole("button", { name: `option:${id}` }));
}

const pickedLabel = () => screen.getByTestId("picked").textContent;

function chooseLevel(level: string) {
    fireEvent.change(screen.getByTestId("level-select"), {
        target: { value: level },
    });
}

function typePeriod(from: string, to: string) {
    fireEvent.change(screen.getByLabelText(filtersCopy.fromLabel), {
        target: { value: from },
    });
    fireEvent.change(screen.getByLabelText(filtersCopy.toLabel), {
        target: { value: to },
    });
}

function apply() {
    fireEvent.click(screen.getByRole("button", { name: filtersCopy.apply }));
}

beforeEach(() => {
    cleanup();
    findUserMock.mockReset();
});

describe("AuditFilters person", () => {
    it("starts on all users without reading anyone", () => {
        renderFilters();

        expect(pickedLabel()).toBe(filtersCopy.userAll);
        expect(findUserMock).toHaveBeenCalledWith(undefined);
    });

    it("names the person from the URL by their email", () => {
        findUserMock.mockReturnValue({
            id: "p2",
            email: "cliente@example.com",
        });

        renderFilters("p2");

        expect(findUserMock).toHaveBeenCalledWith("p2");
        expect(pickedLabel()).toBe("cliente@example.com");
    });

    it("shows the id, never all users, for a person it cannot read", () => {
        renderFilters("archived-1");

        expect(pickedLabel()).toBe("archived-1");
    });

    it("names the chosen person, by id when there is nothing else", () => {
        renderFilters();

        chooseUser("p2");
        expect(pickedLabel()).toBe("cliente@example.com");

        chooseUser("p3");
        expect(pickedLabel()).toBe("p3");
    });

    it("goes back to all users through the leading option", async () => {
        const onApply = renderFilters();

        chooseUser("p2");
        chooseUser(filtersCopy.userAll);
        apply();

        await waitFor(() => expect(onApply).toHaveBeenCalledWith({}));
    });
});

describe("AuditFilters level options", () => {
    it("offers every level, leading with all of them", () => {
        renderFilters();

        const labels = Array.from(
            screen.getByTestId("level-select").querySelectorAll("option")
        ).map((option) => option.textContent);

        expect(labels).toEqual([
            filtersCopy.levelAll,
            levelLabels.sensitive,
            levelLabels.info,
        ]);
    });

    it("starts on all levels", () => {
        renderFilters();

        expect(
            (screen.getByTestId("level-select") as HTMLSelectElement).value
        ).toBe("__all__");
    });
});

describe("AuditFilters applying", () => {
    it("asks for no user filter while the leading option is selected", async () => {
        const onApply = renderFilters();

        apply();

        await waitFor(() => expect(onApply).toHaveBeenCalledWith({}));
    });

    it("sends the chosen user to the listing", async () => {
        const onApply = renderFilters();

        chooseUser("p2");
        apply();

        await waitFor(() =>
            expect(onApply).toHaveBeenCalledWith({ userId: "p2" })
        );
    });

    it("sends the user and the period together", async () => {
        const onApply = renderFilters();

        chooseUser("p2");
        typePeriod("2026-09-01", "2026-09-16");
        apply();

        await waitFor(() =>
            expect(onApply).toHaveBeenCalledWith({
                userId: "p2",
                from: "2026-09-01",
                to: "2026-09-16",
            })
        );
    });

    it("sends the level together with the user and the period", async () => {
        const onApply = renderFilters();

        chooseUser("p2");
        chooseLevel("info");
        typePeriod("2026-09-01", "2026-09-16");
        apply();

        await waitFor(() =>
            expect(onApply).toHaveBeenCalledWith({
                userId: "p2",
                from: "2026-09-01",
                to: "2026-09-16",
                level: "info",
            })
        );
    });

    it("leaves the level out while all levels are selected", async () => {
        const onApply = renderFilters();

        chooseLevel("sensitive");
        chooseLevel("__all__");
        apply();

        await waitFor(() => expect(onApply).toHaveBeenCalledWith({}));
    });

    it("leaves an empty date out of the query instead of sending a blank", async () => {
        const onApply = renderFilters();

        typePeriod("2026-09-01", "");
        apply();

        await waitFor(() =>
            expect(onApply).toHaveBeenCalledWith({ from: "2026-09-01" })
        );
    });

    it("refuses an inverted period before reaching the listing", async () => {
        const onApply = renderFilters();

        typePeriod("2026-09-16", "2026-09-01");
        apply();

        await waitFor(() =>
            expect(document.body.textContent).toContain(
                filtersCopy.validation.rangeInverted
            )
        );
        expect(onApply).not.toHaveBeenCalled();
    });
});

describe("AuditFilters clearing", () => {
    it("drops every filter from the listing in one click", async () => {
        const onApply = renderFilters();
        chooseUser("p2");
        typePeriod("2026-09-01", "2026-09-16");
        apply();
        await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));

        fireEvent.click(
            screen.getByRole("button", { name: filtersCopy.clear })
        );

        expect(onApply).toHaveBeenLastCalledWith({});
    });

    it("puts the level back to all levels", async () => {
        renderFilters();
        chooseLevel("info");

        fireEvent.click(
            screen.getByRole("button", { name: filtersCopy.clear })
        );

        await waitFor(() =>
            expect(
                (screen.getByTestId("level-select") as HTMLSelectElement).value
            ).toBe("__all__")
        );
    });

    it("puts the form back to the leading option and empty dates", async () => {
        renderFilters();
        chooseUser("p2");
        typePeriod("2026-09-01", "2026-09-16");

        fireEvent.click(
            screen.getByRole("button", { name: filtersCopy.clear })
        );

        await waitFor(() => expect(pickedLabel()).toBe(filtersCopy.userAll));
        expect(
            (screen.getByLabelText(filtersCopy.fromLabel) as HTMLInputElement)
                .value
        ).toBe("");
    });

    it("clears the inverted period message along with the values", async () => {
        renderFilters();
        typePeriod("2026-09-16", "2026-09-01");
        apply();
        await waitFor(() =>
            expect(document.body.textContent).toContain(
                filtersCopy.validation.rangeInverted
            )
        );

        fireEvent.click(
            screen.getByRole("button", { name: filtersCopy.clear })
        );

        await waitFor(() =>
            expect(document.body.textContent).not.toContain(
                filtersCopy.validation.rangeInverted
            )
        );
    });
});

import { globalTranslations } from "@repo/internationalization/translations/global";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listAuditEventsMock } = vi.hoisted(() => ({
    listAuditEventsMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(hooks)/useListAuditEvents",
    () => ({ useListAuditEvents: listAuditEventsMock })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useFindUserById",
    () => ({ useFindUserById: () => ({ data: undefined }) })
);

vi.mock("@/shared/hooks/useListUsers", () => ({
    useListUsers: () => ({ data: [] }),
}));

vi.mock("@repo/design-system/components/ui/select", () => ({
    Select: ({
        value,
        options,
    }: {
        value?: string;
        options: { value: string; label: string }[];
    }) => (
        <output>
            {options.find((option) => option.value === value)?.label}
        </output>
    ),
}));

const { AuditListClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(pages)/(home)/AuditListClient"
);
const { parseAuditUserParam } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(validations)/auditUserParam"
);

const { filters } = globalTranslations["pt-br"].apps.app.pages.admin.auditTrail;

const ONE_HOUR_IN_SECONDS = 3600;
const LONGER_THAN_THE_API_TAKES = 129;

beforeEach(() => {
    cleanup();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
    listAuditEventsMock.mockReset();
    listAuditEventsMock.mockReturnValue({ data: [] });
});

describe("userId in the audit trail URL", () => {
    it.each([
        ["absent", undefined],
        ["repeated", ["a", "b"]],
        ["blank", "  "],
        ["too long", "x".repeat(LONGER_THAN_THE_API_TAKES)],
    ])("ignores it when %s", (_, value) => {
        expect(parseAuditUserParam(value)).toBeUndefined();
    });

    it("accepts a single id", () => {
        expect(parseAuditUserParam(" p1 ")).toBe("p1");
    });

    it("filters by the person even when no option carries the id", () => {
        render(<AuditListClient initialUserId="archived-1" />);

        expect(listAuditEventsMock).toHaveBeenLastCalledWith({
            userId: "archived-1",
        });
        expect(screen.getByText("archived-1")).toBeTruthy();
    });

    it("drops the parameter when the filters are cleared", async () => {
        window.history.replaceState(null, "", "/pt-br/admin/audit?userId=p1");
        render(<AuditListClient initialUserId="p1" />);

        fireEvent.click(screen.getByRole("button", { name: filters.clear }));

        await waitFor(() =>
            expect(listAuditEventsMock).toHaveBeenLastCalledWith({})
        );
        expect(window.location.search).toBe("");
    });
});

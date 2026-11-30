import { AuditAction } from "@repo/sdk/src/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
})) as unknown as typeof window.matchMedia;

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));

vi.mock("@/shared/lib/formatDisplayDateTime", () => ({
    useFormatDisplayDateTime: () => (value: string) => `quando:${value}`,
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListAccountActivity",
    () => ({ useListAccountActivity: () => listMock() })
);

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { AccountActivityPanel } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountActivityPanel"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const activityCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.security.activity;
const tableCopy = globalTranslations["pt-br"].components.table;
const retryLabel = globalTranslations["pt-br"].components.button.retry;
const apiErrors = globalTranslations["pt-br"].packages.utils.apiErrors;

const IMPERSONATION = {
    id: "3f1c9a0e5b7d4c2a8e6f1b0d9c7a5e3f",
    action: AuditAction.IMPERSONATION_SESSION,
    actorRole: "operator",
    createdAt: "2026-11-30T13:00:00.000Z",
};
const PASSWORD_CHANGE = {
    id: "a81b2c3d4e5f60718293a4b5c6d7e8f9",
    action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
    actorRole: "self",
    createdAt: "2026-11-29T18:42:11.204Z",
};

function givenList(overrides: Record<string, unknown> = {}) {
    const state = {
        data: [IMPERSONATION, PASSWORD_CHANGE],
        isLoading: false,
        isFetching: false,
        error: null,
        refetch: vi.fn(),
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
        ...overrides,
    };
    listMock.mockReturnValue(state);
    return state;
}

function missingIndexError() {
    return new AxiosError(
        "Request failed with status code 503",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
            status: 503,
            statusText: "Service Unavailable",
            data: { error: { code: "PAGINATION_INDEX_MISSING" } },
            headers: {},
            config: { headers: new AxiosHeaders() },
        }
    );
}

beforeEach(() => {
    listMock.mockReset();
});

afterEach(cleanup);

describe("AccountActivityPanel", () => {
    it("lists each event with its phrase and instant, newest first", () => {
        givenList();

        render(<AccountActivityPanel />);

        const rows = screen.getAllByRole("row").slice(1);
        expect(rows[0]?.textContent).toContain(
            activityCopy.byOthers[AuditAction.IMPERSONATION_SESSION]
        );
        expect(rows[0]?.textContent).toContain(
            `quando:${IMPERSONATION.createdAt}`
        );
        expect(rows[1]?.textContent).toContain(
            activityCopy.actions[AuditAction.ACCOUNT_PASSWORD_CHANGE]
        );
    });

    it("marks only the support access with an icon", () => {
        givenList();

        render(<AccountActivityPanel />);

        const [impersonationRow, passwordRow] = screen
            .getAllByRole("row")
            .slice(1);
        expect(impersonationRow?.querySelector("svg")).not.toBeNull();
        expect(passwordRow?.querySelector("svg")).toBeNull();
    });

    it("shows the empty state when nothing was recorded", () => {
        givenList({ data: [] });

        render(<AccountActivityPanel />);

        expect(screen.getByText(activityCopy.empty)).toBeTruthy();
    });

    it("marks the table busy while the first page loads", () => {
        givenList({ data: [], isLoading: true });

        const { container } = render(<AccountActivityPanel />);

        expect(
            container.querySelector('table[aria-busy="true"]')
        ).not.toBeNull();
        expect(screen.queryByText(activityCopy.empty)).toBeNull();
    });

    it("replaces the table with a translated error and a retry when the index is missing", () => {
        const state = givenList({ data: [], error: missingIndexError() });

        render(<AccountActivityPanel />);

        expect(screen.getByRole("alert").textContent).toContain(
            apiErrors.PAGINATION_INDEX_MISSING
        );
        expect(screen.queryByRole("table")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: retryLabel }));
        expect(state.refetch).toHaveBeenCalled();
    });

    it("offers the next page while the API has more", () => {
        const state = givenList({ hasNextPage: true });

        render(<AccountActivityPanel />);

        fireEvent.click(
            screen.getByRole("button", { name: tableCopy.loadMore })
        );
        expect(state.fetchNextPage).toHaveBeenCalled();
    });

    it("offers no next page at the end of the trail", () => {
        givenList({ hasNextPage: false });

        render(<AccountActivityPanel />);

        expect(
            screen.queryByRole("button", { name: tableCopy.loadMore })
        ).toBeNull();
    });
});

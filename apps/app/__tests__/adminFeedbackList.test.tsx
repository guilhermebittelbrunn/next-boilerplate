import { globalTranslations } from "@repo/internationalization/translations/global";
import { FeedbackStatus } from "@repo/sdk/src/types";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Column = {
    dataIndex: string;
    render: (value: unknown, row: unknown) => ReactNode;
};

const { listMock, mutateMock } = vi.hoisted(() => ({
    listMock: vi.fn(),
    mutateMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(hooks)/useListFeedback",
    () => ({ useListFeedback: (filters: unknown) => listMock(filters) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(hooks)/useFeedbackStatus",
    () => ({
        useFeedbackStatus: () => ({ mutate: mutateMock, isPending: false }),
    })
);
vi.mock("@repo/design-system/components/ui/select", () => ({
    Select: (props: { onValueChange: (value: string) => void }) => (
        <button onClick={() => props.onValueChange("resolved")} type="button">
            pick resolved
        </button>
    ),
}));
vi.mock("@repo/design-system/components/ui/table", () => ({
    Table: (props: {
        columns: Column[];
        dataSource: Record<string, unknown>[];
    }) => (
        <div>
            {props.dataSource.map((record) => (
                <div key={String(record.id)}>
                    {props.columns.map((column) => (
                        <div key={column.dataIndex}>
                            {column.render(record[column.dataIndex], record)}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    ),
}));

const { FeedbackListClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/FeedbackListClient"
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.feedback.list;

const retry = globalTranslations["pt-br"].components.button.retry;

const row = (id: string, status: FeedbackStatus) => ({
    id,
    userId: "p1",
    type: "problem",
    message: `message ${id}`,
    page: "/entities",
    locale: "pt-br",
    status,
    senderName: null,
    senderEmail: null,
    createdAt: "2026-12-23T10:00:00.000Z",
    updatedAt: "2026-12-23T10:00:00.000Z",
});

beforeEach(() => {
    mutateMock.mockReset();
    listMock.mockReturnValue({
        data: [
            row("a", FeedbackStatus.OPEN),
            row("b", FeedbackStatus.RESOLVED),
        ],
        refetch: vi.fn(),
    });
});

describe("FeedbackListClient", () => {
    it("starts on every status and marks an unavailable account", () => {
        render(<FeedbackListClient />);

        expect(listMock).toHaveBeenLastCalledWith({});
        expect(screen.getAllByText(copy.senderUnavailable)).toHaveLength(2);
    });

    it("resolves an open message and reopens a resolved one", () => {
        render(<FeedbackListClient />);

        fireEvent.click(screen.getByText(copy.actions.resolve));
        fireEvent.click(screen.getByText(copy.actions.reopen));

        expect(mutateMock.mock.calls).toEqual([
            [{ id: "a", status: "resolved" }],
            [{ id: "b", status: "open" }],
        ]);
    });

    it("asks for the chosen status when the filter changes", () => {
        render(<FeedbackListClient />);

        fireEvent.click(screen.getByText("pick resolved"));

        expect(listMock).toHaveBeenLastCalledWith({ status: "resolved" });
    });

    it("keeps the filter on screen when the list fails", () => {
        const refetch = vi.fn();
        listMock.mockReturnValue({
            data: [],
            error: new Error("boom"),
            refetch,
        });

        render(<FeedbackListClient />);
        fireEvent.click(
            screen.getByRole("button", { name: new RegExp(retry, "i") })
        );

        expect(screen.getByText("pick resolved")).toBeDefined();
        expect(refetch).toHaveBeenCalled();
    });
});

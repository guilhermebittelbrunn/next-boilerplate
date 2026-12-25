import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id: string; name: string };

const tableCopy = getDictionary().dictionary.components.table;
const EMPTY_TEXT = "Nenhum registro.";
const SEARCH_ANNOUNCE_DELAY_MS = 500;
const ROWS: Row[] = [
    { id: "1", name: "Alfa" },
    { id: "2", name: "Beta" },
];

type Props = Partial<ComponentProps<typeof Table<Row>>> & {
    term?: string;
    onTerm?: (value: string) => void;
};

function Harness({ term = "", onTerm, ...props }: Props) {
    const [value, setValue] = useState(term);
    return (
        <Table<Row>
            columns={[{ dataIndex: "name", title: "Nome" }]}
            dataSource={ROWS}
            locale={{ emptyText: EMPTY_TEXT }}
            rowKey="id"
            search={{
                value,
                maxLength: 255,
                onChange: (next) => {
                    onTerm?.(next);
                    setValue(next);
                },
            }}
            {...props}
        />
    );
}

const field = () =>
    screen.getByRole("searchbox", { name: tableCopy.searchLabel });
const noResults = (term: string) =>
    tableCopy.searchNoResults.replace("{term}", term);
const announcement = () =>
    screen.getAllByRole("status").at(-1)?.textContent ?? "";
const settle = () =>
    act(() => {
        vi.advanceTimersByTime(SEARCH_ANNOUNCE_DELAY_MS);
    });

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("Table with a caller-resolved search", () => {
    it("shows the rows it is given without filtering them", () => {
        const onTerm = vi.fn();
        render(<Harness onTerm={onTerm} />);

        fireEvent.change(field(), { target: { value: "zzz" } });

        expect(onTerm).toHaveBeenCalledWith("zzz");
        expect(screen.getByText("Alfa")).toBeTruthy();
        expect(screen.getByText("Beta")).toBeTruthy();
        expect(field().getAttribute("maxlength")).toBe("255");
    });

    it("says nothing matched even with no rows loaded, and clears back to the field", () => {
        const onTerm = vi.fn();
        render(<Harness dataSource={[]} onTerm={onTerm} term="@@" />);

        expect(screen.getByText(noResults("@@"))).toBeTruthy();
        const [, emptyStateClear] = screen.getAllByRole("button", {
            name: tableCopy.clearSearch,
        });
        fireEvent.click(emptyStateClear);

        expect(onTerm).toHaveBeenCalledWith("");
        expect(document.activeElement).toBe(field());
        expect(screen.getByText(EMPTY_TEXT)).toBeTruthy();
    });

    it("keeps offering more when a page came back empty", () => {
        render(
            <Harness dataSource={[]} hasMore onLoadMore={vi.fn()} term="a" />
        );

        expect(screen.getByText(tableCopy.searchPendingPages)).toBeTruthy();
        expect(
            screen.getByRole("button", { name: tableCopy.loadMore })
        ).toBeTruthy();
    });

    it("says there is more when announcing a partial result", () => {
        vi.useFakeTimers();
        render(<Harness hasMore onLoadMore={vi.fn()} term="a" />);

        settle();

        expect(announcement()).toBe(
            tableCopy.searchResultsMore.replace("{count}", "2")
        );
    });

    it("announces nothing while the rows are still the previous term's", () => {
        vi.useFakeTimers();
        render(<Harness loading term="a" />);

        settle();

        expect(screen.getByText("Alfa")).toBeTruthy();
        expect(screen.getByRole("table").getAttribute("aria-busy")).toBe(
            "true"
        );
        expect(announcement()).toBe("");
    });

    it("puts the error where the rows were and keeps the field", () => {
        vi.useFakeTimers();
        render(
            <Harness
                errorContent={<p>falhou</p>}
                hasMore
                onLoadMore={vi.fn()}
                term="a"
            />
        );

        settle();

        expect(screen.getByText("falhou")).toBeTruthy();
        expect(field()).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
        expect(
            screen.queryByRole("button", { name: tableCopy.loadMore })
        ).toBeNull();
        expect(announcement()).toBe("");
    });
});

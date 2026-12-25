import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id: string; name: string };

const tableCopy = getDictionary().dictionary.components.table;
const PAGE_SIZE = 3;
const TWO = 2;
const THREE = 3;
const FOUR = 4;
const FIVE = 5;

const buildRows = (count: number): Row[] =>
    Array.from({ length: count }, (_, index) => ({
        id: String(index + 1),
        name: `Registro ${index + 1}`,
    }));

const rowName = (row: Row) => row.name;

function Harness({
    rows,
    onChange,
    loading,
    paged = false,
}: {
    rows: Row[];
    onChange?: (keys: string[]) => void;
    loading?: boolean;
    paged?: boolean;
}) {
    const [keys, setKeys] = useState<string[]>([]);
    return (
        <Table<Row>
            columns={[{ dataIndex: "name", title: "Nome" }]}
            dataSource={rows}
            loading={loading}
            pagination={paged ? { pageSize: PAGE_SIZE } : false}
            rowKey="id"
            searchFields={["name"]}
            selection={{
                selectedKeys: keys,
                onChange: (next) => {
                    setKeys(next);
                    onChange?.(next);
                },
                getRowName: rowName,
            }}
        />
    );
}

const headerBox = () =>
    screen.getByRole("checkbox", { name: tableCopy.selectAll });
const rowBox = (name: string) =>
    screen.getByRole("checkbox", {
        name: tableCopy.selectRow.replace("{name}", () => name),
    });
const checkedState = (element: HTMLElement) =>
    element.getAttribute("aria-checked");
const search = (value: string) =>
    fireEvent.change(screen.getByRole("searchbox"), { target: { value } });

afterEach(cleanup);

describe("Table selection", () => {
    it("renders no checkbox without the prop", () => {
        render(
            <Table<Row>
                columns={[{ dataIndex: "name" }]}
                dataSource={buildRows(TWO)}
            />
        );

        expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("marks and unmarks a row, and shows the header as partial", () => {
        const onChange = vi.fn();
        render(<Harness onChange={onChange} rows={buildRows(THREE)} />);

        fireEvent.click(rowBox("Registro 2"));

        expect(onChange).toHaveBeenLastCalledWith(["2"]);
        expect(checkedState(headerBox())).toBe("mixed");
        expect(
            rowBox("Registro 2").closest("tr")?.getAttribute("data-state")
        ).toBe("selected");

        fireEvent.click(rowBox("Registro 2"));

        expect(onChange).toHaveBeenLastCalledWith([]);
        expect(checkedState(headerBox())).toBe("false");
    });

    it("completes a partial selection from the header, then clears it", () => {
        const onChange = vi.fn();
        render(<Harness onChange={onChange} paged rows={buildRows(FIVE)} />);
        fireEvent.click(rowBox("Registro 1"));

        fireEvent.click(headerBox());

        expect(onChange).toHaveBeenLastCalledWith(["1", "2", "3"]);
        expect(checkedState(headerBox())).toBe("true");

        fireEvent.click(headerBox());

        expect(onChange).toHaveBeenLastCalledWith([]);
    });

    it("clears when the search changes", () => {
        render(<Harness rows={buildRows(THREE)} />);
        fireEvent.click(rowBox("Registro 1"));

        search("Registro");

        expect(checkedState(rowBox("Registro 1"))).toBe("false");
    });

    it("clears when the local page changes", () => {
        const onChange = vi.fn();
        render(<Harness onChange={onChange} paged rows={buildRows(FIVE)} />);
        fireEvent.click(rowBox("Registro 1"));

        fireEvent.click(
            screen.getByRole("button", { name: tableCopy.nextPage })
        );

        expect(onChange).toHaveBeenLastCalledWith([]);
    });

    it("keeps the selection when more rows are loaded", () => {
        const { rerender } = render(<Harness rows={buildRows(TWO)} />);
        fireEvent.click(headerBox());

        rerender(<Harness rows={buildRows(FOUR)} />);

        expect(checkedState(rowBox("Registro 1"))).toBe("true");
        expect(checkedState(headerBox())).toBe("mixed");
    });

    it("keeps a dollar sign in the row name literal", () => {
        render(<Harness rows={[{ id: "1", name: "Plano $& $1" }]} />);

        expect(rowBox("Plano $& $1")).toBeTruthy();
    });

    it.each([
        ["while loading", <Harness key="loading" loading rows={[]} />],
        ["when empty", <Harness key="empty" rows={[]} />],
    ])("disables the header checkbox %s", (_, table) => {
        render(table);

        expect((headerBox() as HTMLButtonElement).disabled).toBe(true);
    });
});

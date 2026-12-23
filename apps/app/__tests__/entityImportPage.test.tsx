import { ENTITY_IMPORT_MAX_ROWS } from "@repo/sdk/src/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    panelMock,
    usageMock,
    balanceMock,
    startMock,
    runMock,
    errorMock,
    downloadMock,
} = vi.hoisted(() => ({
    panelMock: vi.fn(),
    usageMock: vi.fn(),
    balanceMock: vi.fn(),
    startMock: vi.fn(),
    runMock: vi.fn(),
    errorMock: vi.fn(),
    downloadMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/shared/lib/downloadTextFile", () => ({
    downloadTextFile: downloadMock,
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage",
    () => ({ useEntityUsage: () => ({ data: usageMock() }) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindCreditBalance",
    () => ({ useFindCreditBalance: () => ({ data: balanceMock() }) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityImport",
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        useEntityImport: () => ({
            run: runMock(),
            start: startMock,
            resume: vi.fn(),
            isSending: false,
            errorMessage: errorMock(),
        }),
    })
);

const ImportEntitiesPage = (
    await import(
        "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/import/page"
    )
).default;

const OVER_ROW_CAP = ENTITY_IMPORT_MAX_ROWS + 1;
const CSV = "Nome;Tipo\nAna;Cliente\nBia;Cliente\n;Cliente\n";

/** jsdom's `File` has no `arrayBuffer`. */
function csvFile(text: string) {
    const file = new File([text], "clientes.csv", { type: "text/csv" });
    const bytes = new TextEncoder().encode(text);
    Object.defineProperty(file, "arrayBuffer", {
        value: () => Promise.resolve(bytes.buffer),
    });
    return file;
}

function choose(text: string) {
    const input =
        document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) {
        throw new Error("no file input");
    }
    fireEvent.change(input, { target: { files: [csvFile(text)] } });
}

async function reachReview() {
    render(<ImportEntitiesPage />);
    choose(CSV);
    fireEvent.click(
        await screen.findByRole("button", { name: "Conferir linhas" })
    );
    return await screen.findByRole("button", { name: "Importar 2 linhas" });
}

beforeEach(() => {
    for (const mock of [
        panelMock,
        usageMock,
        balanceMock,
        startMock,
        runMock,
        errorMock,
        downloadMock,
    ]) {
        mock.mockReset();
    }
    runMock.mockReturnValue(null);
    errorMock.mockReturnValue(null);
    panelMock.mockReturnValue({
        isImpersonating: false,
        impersonatedFirebaseUid: null,
        impersonatedLabel: null,
    });
});

afterEach(cleanup);

describe("ImportEntitiesPage", () => {
    it("goes from the file to the confirmation and sends the ready rows", async () => {
        const confirm = await reachReview();

        expect(screen.getByText("Informe o nome.")).toBeTruthy();
        expect(startMock).not.toHaveBeenCalled();
        fireEvent.click(confirm);

        expect(startMock).toHaveBeenCalledWith([
            expect.objectContaining({ name: "Ana" }),
            expect.objectContaining({ name: "Bia" }),
        ]);
    });

    it("blocks the confirmation when the rows do not fit the plan", async () => {
        usageMock.mockReturnValue({ limit: 3, used: 2, creditCost: null });

        const confirm = await reachReview();

        expect(confirm.hasAttribute("disabled")).toBe(true);
        expect(
            screen.getByText("Cabe 1 das 2 linhas no seu plano.")
        ).toBeTruthy();
    });

    it("blocks the confirmation when the balance does not cover the cost", async () => {
        usageMock.mockReturnValue({ limit: null, used: null, creditCost: 5 });
        balanceMock.mockReturnValue({ balance: 7 });

        const confirm = await reachReview();

        expect(confirm.hasAttribute("disabled")).toBe(true);
        expect(screen.getByText("Créditos insuficientes")).toBeTruthy();
    });

    it("shows cost and balance when they cover the rows", async () => {
        usageMock.mockReturnValue({ limit: null, used: null, creditCost: 5 });
        balanceMock.mockReturnValue({ balance: 40 });

        const confirm = await reachReview();

        expect(confirm.hasAttribute("disabled")).toBe(false);
        expect(
            screen.getByText("Custo da importação: 10 créditos. Seu saldo: 40.")
        ).toBeTruthy();
    });

    it("stays on the file step when there is nothing to import", async () => {
        render(<ImportEntitiesPage />);

        choose("Nome;Tipo\n");

        expect((await screen.findByRole("alert")).textContent).toBe(
            "O arquivo não tem linhas para importar."
        );
        expect(
            screen.queryByRole("button", { name: "Conferir linhas" })
        ).toBeNull();
    });

    it("refuses more than 500 rows with the count", async () => {
        render(<ImportEntitiesPage />);

        choose(`Nome\n${"a\n".repeat(OVER_ROW_CAP)}`);

        expect((await screen.findByRole("alert")).textContent).toContain(
            "501 linhas"
        );
    });

    it("does not let an admin acting as someone choose a file", () => {
        panelMock.mockReturnValue({
            isImpersonating: true,
            impersonatedFirebaseUid: "target-1",
            impersonatedLabel: "Alice",
        });

        render(<ImportEntitiesPage />);

        expect(
            screen
                .getByRole("button", { name: "Escolher arquivo" })
                .hasAttribute("disabled")
        ).toBe(true);
    });

    it("asks for the required columns the file does not suggest", async () => {
        render(<ImportEntitiesPage />);
        choose("foo;bar\na;b\n");

        fireEvent.click(
            await screen.findByRole("button", { name: "Conferir linhas" })
        );

        expect(
            await screen.findAllByText("Escolha a coluna deste campo.")
        ).toHaveLength(2);
    });

    it("tells apart unanswered rows from unsent ones in an interrupted run", async () => {
        errorMock.mockReturnValue("falhou");
        const confirm = await reachReview();
        runMock.mockReturnValue({
            total: 2,
            sent: 0,
            unconfirmed: 1,
            imported: 0,
            rejected: [],
        });
        fireEvent.click(confirm);

        expect(screen.getByText("A importação parou")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Encerrar" }));
        fireEvent.click(
            screen.getByRole("button", { name: "Baixar linhas com erro" })
        );

        const [, csv] = downloadMock.mock.calls[0] as [string, string];
        const [, ana, bia] = csv.split("\r\n");
        expect(ana).toContain("O envio caiu antes da resposta.");
        expect(bia).toContain("A linha não foi enviada.");
    });

    it("accepts exactly 500 rows", async () => {
        render(<ImportEntitiesPage />);

        choose(`Nome;Tipo\n${"a;Cliente\n".repeat(ENTITY_IMPORT_MAX_ROWS)}`);

        expect(
            await screen.findByRole("button", { name: "Conferir linhas" })
        ).toBeTruthy();
    });
});

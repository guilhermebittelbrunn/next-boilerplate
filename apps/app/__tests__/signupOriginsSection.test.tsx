import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { originsMock } = vi.hoisted(() => ({ originsMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(hooks)/useSignupOrigins",
    () => ({ useSignupOrigins: () => originsMock() })
);

const { SignupOriginsSection } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/SignupOriginsSection"
);

const THREE_COLUMNS = 3;
const TRUNCATED_NOTICE = /2\.000 registros/;
const UTM_HINT = /utm_source/;

const EMPTY = {
    days: 30,
    origins: [],
    others: null,
    unknown: { signUps: 0, waitlist: 0 },
    truncated: false,
};

const given = (state: Record<string, unknown>) =>
    originsMock.mockReturnValue({
        data: undefined,
        isLoading: false,
        isPlaceholderData: false,
        error: null,
        refetch: vi.fn(),
        isFetching: false,
        ...state,
    });

beforeEach(() => originsMock.mockReset());
afterEach(cleanup);

describe("SignupOriginsSection", () => {
    it("shows a skeleton while loading", () => {
        given({ isLoading: true });
        render(<SignupOriginsSection />);

        expect(screen.queryByRole("table")).toBeNull();
        expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    });

    it("says the period was empty", () => {
        given({ data: EMPTY });
        render(<SignupOriginsSection />);

        expect(
            screen.getByText("Nenhum cadastro nos últimos 30 dias.")
        ).toBeTruthy();
        expect(screen.getByText(UTM_HINT)).toBeTruthy();
    });

    it("keeps the period selector on error", () => {
        given({ error: new Error("boom") });
        render(<SignupOriginsSection />);

        expect(screen.getByRole("combobox")).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("renders the name as text, without the waitlist column", () => {
        given({
            data: {
                ...EMPTY,
                origins: [{ origin: "<b>x</b>", signUps: 2, waitlist: 0 }],
            },
        });
        render(<SignupOriginsSection />);

        expect(screen.getByRole("rowheader").textContent).toBe("<b>x</b>");
        expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    });

    it("shows others, the unknown row last and the truncation notice", () => {
        given({
            data: {
                ...EMPTY,
                origins: [{ origin: "ads", signUps: 2, waitlist: 1 }],
                others: { origins: 2, signUps: 1, waitlist: 1 },
                unknown: { signUps: 3, waitlist: 0 },
                truncated: true,
            },
        });
        render(<SignupOriginsSection />);

        expect(
            screen.getAllByRole("rowheader").map((cell) => cell.textContent)
        ).toEqual(["ads", "Outras origens (2)", "Sem origem identificada"]);
        expect(screen.getAllByRole("columnheader")).toHaveLength(THREE_COLUMNS);
        expect(screen.getByText(TRUNCATED_NOTICE)).toBeTruthy();
    });
});

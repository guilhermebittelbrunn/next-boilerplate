import { pickClientDictionary } from "@repo/internationalization/clientDictionary";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/account",
    useRouter: () => ({ push }),
}));

const fetchMock = vi.fn();
const assign = vi.fn();

async function chooseSpanish() {
    const { registerDictionary } = await import(
        "@repo/internationalization/registry"
    );
    registerDictionary(
        "pt-br",
        pickClientDictionary("app", "pt-br").dictionary
    );
    const { LanguageSwitcher } = await import(
        "@/shared/components/ui/LanguageSwitcher"
    );
    render(<LanguageSwitcher />);
    fireEvent.pointerDown(screen.getByRole("button"), {
        button: 0,
        ctrlKey: false,
    });
    fireEvent.click(screen.getByText("Español"));
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("location", { ...window.location, assign });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("panel language switch", () => {
    it("navigates only after the new texts arrived", async () => {
        let answer: ((response: Response) => void) | undefined;
        fetchMock.mockReturnValue(
            new Promise<Response>((resolve) => {
                answer = resolve;
            })
        );

        await chooseSpanish();

        expect(fetchMock).toHaveBeenCalledWith("/api/dictionary/app/es");
        expect(push).not.toHaveBeenCalled();

        answer?.(Response.json(pickClientDictionary("app", "es")));

        await waitFor(() => expect(push).toHaveBeenCalledWith("/es/account"));
        expect(assign).not.toHaveBeenCalled();
    });

    it("loads the whole page in the new language when the request fails", async () => {
        fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

        await chooseSpanish();

        await waitFor(() => expect(assign).toHaveBeenCalledWith("/es/account"));
        expect(push).not.toHaveBeenCalled();
    });
});

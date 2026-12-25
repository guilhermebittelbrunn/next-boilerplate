/** biome-ignore-all lint/suspicious/useAwait: only an async act flushes the promises the generation settles on. */
import { getDictionary } from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { generateMock, panelMock } = vi.hoisted(() => ({
    generateMock: vi.fn(),
    panelMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { ai: { generate: generateMock } },
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));

const { AiExample } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/playground/(components)/AiExample"
);

const aiCopy = getDictionary().dictionary.apps.app.pages.common.playground.ai;
const apiErrors = getDictionary().dictionary.packages.utils.apiErrors;

let onText: (text: string) => void;
let resolve: (outcome: { truncated: boolean }) => void;
let reject: (error: unknown) => void;

function renderExample() {
    return render(
        <QueryClientProvider client={new QueryClient()}>
            <AiExample />
        </QueryClientProvider>
    );
}

const field = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const button = () => screen.getByRole("button") as HTMLButtonElement;
const region = () => screen.getByRole("region", { name: aiCopy.responseLabel });

async function submit(prompt: string) {
    fireEvent.change(field(), { target: { value: prompt } });
    await act(async () => {
        fireEvent.click(button(), { detail: 1 });
    });
}

beforeEach(() => {
    panelMock.mockReturnValue({ isImpersonating: false });
    generateMock.mockReset();
    generateMock.mockImplementation(
        (_body: unknown, options: { onText: (text: string) => void }) => {
            onText = options.onText;
            return new Promise((onResolve, onReject) => {
                resolve = onResolve;
                reject = onReject;
            });
        }
    );
});

describe("AiExample", () => {
    it("shows the response growing, then announces the end", async () => {
        renderExample();
        expect(region().textContent).toContain(aiCopy.empty);

        button().focus();
        await submit("oi");

        expect(button().textContent).toBe(aiCopy.stop);
        expect(document.activeElement).toBe(button());
        expect(field().disabled).toBe(true);
        expect(region().getAttribute("aria-busy")).toBe("true");
        expect(screen.getByRole("status").textContent).toBe(
            aiCopy.status.generating
        );

        await act(async () => {
            onText("resposta");
            resolve({ truncated: false });
        });

        expect(region().textContent).toContain("resposta");
        expect(region().getAttribute("aria-busy")).toBe("false");
        expect(button().textContent).toBe(aiCopy.generate);
        expect(document.activeElement).toBe(button());
        expect(screen.getByRole("status").textContent).toBe(aiCopy.status.done);
    });

    it("refuses a blank prompt at the field", async () => {
        renderExample();

        await submit("   ");

        await waitFor(() =>
            expect(
                screen.getAllByText(aiCopy.promptRequired).length
            ).toBeGreaterThan(0)
        );
        expect(generateMock).not.toHaveBeenCalled();
    });

    it("stops without submitting again, and not on the second click of a double click", async () => {
        renderExample();
        await submit("oi");
        await act(async () => {
            onText("parcial");
        });

        await act(async () => {
            fireEvent.click(button(), { detail: 2 });
        });
        expect(button().textContent).toBe(aiCopy.stop);

        await act(async () => {
            fireEvent.click(button(), { detail: 1 });
        });

        expect(generateMock).toHaveBeenCalledTimes(1);
        expect(region().textContent).toContain("parcial");
        expect(region().textContent).toContain(aiCopy.status.stopped);
    });

    it("says the response was cut", async () => {
        renderExample();
        await submit("oi");

        await act(async () => {
            onText("longa");
            resolve({ truncated: true });
        });

        expect(region().textContent).toContain(aiCopy.status.truncated);
    });

    it("links to billing when the credits are not enough, keeping the prompt", async () => {
        renderExample();
        await submit("oi");

        await act(async () => {
            reject(
                new AxiosError("x", "x", undefined, undefined, {
                    status: 402,
                    statusText: "",
                    headers: {},
                    config: {} as never,
                    data: { error: { code: "CREDITS_INSUFFICIENT" } },
                })
            );
        });

        expect(screen.getByRole("alert").textContent).toContain(
            apiErrors.CREDITS_INSUFFICIENT
        );
        expect(
            screen
                .getByRole("link", { name: aiCopy.buyCredits })
                .getAttribute("href")
        ).toBe("/pt-br/account?tab=billing");
        expect(field().value).toBe("oi");
    });

    it("is disabled and explains why while impersonating", () => {
        panelMock.mockReturnValue({ isImpersonating: true });

        renderExample();

        expect(button().disabled).toBe(true);
        expect(screen.getByText(aiCopy.readOnly)).toBeDefined();
    });
});

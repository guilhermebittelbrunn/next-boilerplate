// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { leaveMock } = vi.hoisted(() => ({ leaveMock: vi.fn() }));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: vi.fn(),
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        waitlist: { leave: (...args: unknown[]) => leaveMock(...args) },
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/waitlist/leave",
    useRouter: () => ({ push: vi.fn() }),
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { LeaveWaitlistClient } = await import(
    "@/app/[locale]/waitlist/leave/leave-waitlist-client"
);

const leaveCopy = globalTranslations["pt-br"].apps.web.pages.waitlist.leave;

function renderPage(token: string) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <LocaleProvider>
                <LeaveWaitlistClient token={token} />
            </LocaleProvider>
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    leaveMock.mockResolvedValue({ left: true });
    window.history.replaceState(null, "", "/pt-br/waitlist/leave?token=tok");
});

afterEach(cleanup);

describe("leave waitlist page", () => {
    it("explains the broken link and offers no button without a token", () => {
        renderPage("");

        expect(screen.getByText(leaveCopy.invalid.title)).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("drops the token from the address bar once the page holds it", async () => {
        renderPage("tok");

        await waitFor(() => expect(window.location.search).toBe(""));
    });

    it("leaves once, even with two clicks while pending", async () => {
        let resolveLeave: ((value: { left: true }) => void) | undefined;
        leaveMock.mockReturnValue(
            new Promise((resolve) => {
                resolveLeave = resolve;
            })
        );
        renderPage("tok");
        const button = screen.getByRole("button", { name: leaveCopy.button });

        fireEvent.click(button);
        fireEvent.click(button);
        await act(async () => {
            resolveLeave?.({ left: true });
            await Promise.resolve();
        });

        expect(leaveMock).toHaveBeenCalledTimes(1);
        expect(leaveMock).toHaveBeenCalledWith({ token: "tok" });
        expect(await screen.findByText(leaveCopy.done.title)).toBeTruthy();
        expect(document.activeElement?.textContent).toBe(leaveCopy.done.title);
    });
});
